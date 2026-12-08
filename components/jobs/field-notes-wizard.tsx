"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { analyzeFieldNotes, saveFieldReportAction } from "@/app/jobs/notes-actions";
import { LABOR_RATE_USD } from "@/lib/field-notes/config";
import { reportTotals } from "@/lib/field-notes/costs";
import type { FieldReport } from "@/lib/field-notes/schema";
import { formatCurrency } from "@/lib/format";

const INPUT =
  "w-full rounded-md border border-line bg-surface px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent";

// Text fields keep what the user types; numbers are converted when saving.
type EditableItem = {
  id: string;
  description: string;
  quantity: string;
  unitCost: string;
};
type EditableDraft = {
  materials: EditableItem[];
  laborHours: string;
  customerSummary: string;
};

function toEditable(report: FieldReport): EditableDraft {
  return {
    materials: report.materials.map((item) => ({
      id: crypto.randomUUID(),
      description: item.description,
      quantity: String(item.quantity),
      unitCost: String(item.unitCost),
    })),
    laborHours: report.laborHours === null ? "" : String(report.laborHours),
    customerSummary: report.customerSummary,
  };
}

function toReport(draft: EditableDraft): FieldReport {
  return {
    materials: draft.materials.map((item) => ({
      description: item.description,
      quantity: Number(item.quantity),
      unitCost: Number(item.unitCost),
    })),
    laborHours: draft.laborHours.trim() === "" ? null : Number(draft.laborHours),
    customerSummary: draft.customerSummary,
  };
}

// Live totals while editing. Invalid numbers count as zero until fixed.
function previewTotals(draft: EditableDraft) {
  const finite = (value: number) => (Number.isFinite(value) ? value : 0);
  const report = toReport(draft);
  return reportTotals({
    ...report,
    materials: report.materials.map((item) => ({
      ...item,
      quantity: finite(item.quantity),
      unitCost: finite(item.unitCost),
    })),
    laborHours: report.laborHours === null ? null : finite(report.laborHours),
  });
}

export function FieldNotesWizard({
  jobId,
  providerName,
  simulated,
}: {
  jobId: string;
  providerName: string;
  simulated: boolean;
}) {
  const router = useRouter();
  const [notes, setNotes] = useState("");
  const [draft, setDraft] = useState<EditableDraft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function analyze() {
    setError(null);
    startTransition(async () => {
      const result = await analyzeFieldNotes({ jobId, notes });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setDraft(toEditable(result.draft));
    });
  }

  function save() {
    if (!draft) return;
    setError(null);
    startTransition(async () => {
      const result = await saveFieldReportAction({
        jobId,
        notes,
        report: toReport(draft),
      });
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push("/");
    });
  }

  function updateItem(id: string, change: Partial<EditableItem>) {
    setDraft((current) =>
      current
        ? {
            ...current,
            materials: current.materials.map((item) =>
              item.id === id ? { ...item, ...change } : item,
            ),
          }
        : current,
    );
  }

  const badge = (
    <p className="text-xs text-muted">
      Draft by: {providerName}
      {simulated && (
        <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-200">
          Simulated
        </span>
      )}
    </p>
  );

  const errorMessage = error && (
    <p role="alert" className="text-sm text-danger">
      {error}
    </p>
  );

  if (!draft) {
    return (
      <div className="space-y-4 rounded-lg border border-line bg-surface p-5">
        <div>
          <label htmlFor="notes" className="mb-1 block text-sm font-medium">
            What did you do on site?
          </label>
          <textarea
            id="notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={8}
            maxLength={4000}
            className={INPUT}
            placeholder="Replaced faucet cartridge $12.50. Used 2 supply lines at $8 each. Worked 1.5 hours."
          />
          <p className="mt-1 text-xs text-muted">
            Write parts with their price and the time you spent. You will
            review everything before it is saved.
          </p>
        </div>
        {badge}
        {errorMessage}
        <div className="flex justify-end">
          <button
            type="button"
            onClick={analyze}
            disabled={pending}
            aria-busy={pending}
            className="inline-flex min-h-9 items-center rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-foreground hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? "Drafting..." : "Draft report"}
          </button>
        </div>
      </div>
    );
  }

  const totals = previewTotals(draft);

  return (
    <div className="space-y-5 rounded-lg border border-line bg-surface p-5">
      <div>
        <h2 className="font-medium">Review the draft</h2>
        <p className="text-sm text-muted">
          Check every line. Nothing is saved until you press Save report.
        </p>
        <div className="mt-1">{badge}</div>
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Parts</legend>
        {draft.materials.length === 0 && (
          <p className="text-sm text-muted">No parts found. Add them below.</p>
        )}
        {draft.materials.map((item, index) => (
          <div key={item.id} className="grid grid-cols-12 items-center gap-2">
            <input
              aria-label={`Part ${index + 1} description`}
              value={item.description}
              onChange={(event) =>
                updateItem(item.id, { description: event.target.value })
              }
              className={`${INPUT} col-span-12 sm:col-span-6`}
            />
            <input
              aria-label={`Part ${index + 1} quantity`}
              inputMode="decimal"
              value={item.quantity}
              onChange={(event) =>
                updateItem(item.id, { quantity: event.target.value })
              }
              className={`${INPUT} col-span-4 sm:col-span-2`}
            />
            <input
              aria-label={`Part ${index + 1} unit cost`}
              inputMode="decimal"
              value={item.unitCost}
              onChange={(event) =>
                updateItem(item.id, { unitCost: event.target.value })
              }
              className={`${INPUT} col-span-5 sm:col-span-3`}
            />
            <button
              type="button"
              aria-label={`Remove part ${index + 1}`}
              onClick={() =>
                setDraft({
                  ...draft,
                  materials: draft.materials.filter(
                    (current) => current.id !== item.id,
                  ),
                })
              }
              className="col-span-3 rounded-md border border-line px-2 py-2 text-sm hover:bg-surface-muted sm:col-span-1"
            >
              ✕
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() =>
            setDraft({
              ...draft,
              materials: [
                ...draft.materials,
                { id: crypto.randomUUID(), description: "", quantity: "1", unitCost: "0" },
              ],
            })
          }
          className="text-sm text-accent underline-offset-2 hover:underline"
        >
          Add a part
        </button>
        <p className="text-xs text-muted">Columns: description, quantity, unit cost (USD).</p>
      </fieldset>

      <div>
        <label htmlFor="labor" className="mb-1 block text-sm font-medium">
          Labor hours (billed at {formatCurrency(LABOR_RATE_USD)}/hour)
        </label>
        <input
          id="labor"
          inputMode="decimal"
          value={draft.laborHours}
          onChange={(event) =>
            setDraft({ ...draft, laborHours: event.target.value })
          }
          className={`${INPUT} sm:w-40`}
        />
      </div>

      <div>
        <label htmlFor="summary" className="mb-1 block text-sm font-medium">
          Summary for the customer
        </label>
        <textarea
          id="summary"
          value={draft.customerSummary}
          onChange={(event) =>
            setDraft({ ...draft, customerSummary: event.target.value })
          }
          rows={3}
          maxLength={1000}
          className={INPUT}
        />
      </div>

      <dl className="grid grid-cols-3 gap-3 rounded-md bg-surface-muted p-3 text-sm">
        <div>
          <dt className="text-xs text-muted">Parts</dt>
          <dd className="font-medium tabular-nums">{formatCurrency(totals.materials)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Labor</dt>
          <dd className="font-medium tabular-nums">{formatCurrency(totals.labor)}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted">Total cost</dt>
          <dd className="font-semibold tabular-nums">{formatCurrency(totals.total)}</dd>
        </div>
      </dl>

      {errorMessage}

      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            setDraft(null);
            setError(null);
          }}
          disabled={pending}
          className="text-sm text-muted underline-offset-2 hover:underline disabled:opacity-60"
        >
          Back to notes
        </button>
        <button
          type="button"
          onClick={save}
          disabled={pending}
          aria-busy={pending}
          className="inline-flex min-h-9 items-center rounded-md bg-accent px-3 py-1.5 text-sm font-medium text-accent-foreground hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "Saving..." : "Save report"}
        </button>
      </div>
    </div>
  );
}

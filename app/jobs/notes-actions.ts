"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { getAnalyzer } from "@/lib/field-notes/analyzer";
import { REPORT_STATUSES } from "@/lib/field-notes/config";
import {
  analyzeInputSchema,
  fieldReportSchema,
  saveInputSchema,
  type FieldReport,
} from "@/lib/field-notes/schema";
import { getJobForNotes, saveFieldReport } from "@/lib/jobs/queries";
import { createClient } from "@/lib/supabase/server";

export type AnalyzeResult =
  | {
      ok: true;
      draft: FieldReport;
      provider: { name: string; simulated: boolean };
    }
  | { ok: false; error: string };

export type SaveResult = { ok: true } | { ok: false; error: string };

const SIGN_IN_AGAIN = "Your session expired. Please sign in again.";

// Checks shared by both actions: the job must exist, be visible to the user,
// have no report yet and be in a status that allows one.
async function checkJobCanTakeReport(jobId: string) {
  const supabase = await createClient();
  const job = await getJobForNotes(supabase, jobId);

  if (!job) return { ok: false, error: "Job not found." } as const;
  if (job.field_notes !== null) {
    return { ok: false, error: "This job already has a report." } as const;
  }
  if (!REPORT_STATUSES.includes(job.status)) {
    return {
      ok: false,
      error: "Start the job before adding field notes.",
    } as const;
  }
  return { ok: true, job, supabase } as const;
}

export async function analyzeFieldNotes(input: unknown): Promise<AnalyzeResult> {
  const parsed = analyzeInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid notes." };
  }

  const user = await getCurrentUser();
  if (!user) return { ok: false, error: SIGN_IN_AGAIN };

  try {
    const check = await checkJobCanTakeReport(parsed.data.jobId);
    if (!check.ok) return { ok: false, error: check.error };

    const analyzer = getAnalyzer();
    const raw = await analyzer.analyze(parsed.data.notes, {
      jobTitle: check.job.title,
    });

    // Never trust the analyzer's output: validate it like any other input.
    const draft = fieldReportSchema.safeParse(raw);
    if (!draft.success) {
      console.error("[notes] analyzer returned an invalid report", draft.error);
      return {
        ok: false,
        error: "The analysis gave an unexpected result. Edit the notes and try again.",
      };
    }

    return {
      ok: true,
      draft: draft.data,
      provider: { name: analyzer.name, simulated: analyzer.simulated },
    };
  } catch (error) {
    console.error("[notes] analyzeFieldNotes", error);
    return { ok: false, error: "Could not analyze the notes. Please try again." };
  }
}

export async function saveFieldReportAction(input: unknown): Promise<SaveResult> {
  const parsed = saveInputSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid report." };
  }

  const user = await getCurrentUser();
  if (!user) return { ok: false, error: SIGN_IN_AGAIN };

  try {
    const check = await checkJobCanTakeReport(parsed.data.jobId);
    if (!check.ok) return { ok: false, error: check.error };

    const saved = await saveFieldReport(
      check.supabase,
      parsed.data.jobId,
      parsed.data.notes,
      parsed.data.report,
    );
    if (!saved) {
      return { ok: false, error: "This job can no longer take a report." };
    }
  } catch (error) {
    console.error("[notes] saveFieldReport", error);
    return { ok: false, error: "Could not save the report. Please try again." };
  }

  revalidatePath("/");
  revalidatePath(`/jobs/${parsed.data.jobId}/notes`);
  return { ok: true };
}

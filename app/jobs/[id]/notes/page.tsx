import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";
import { AppShell } from "@/components/app-shell";
import { FieldNotesWizard } from "@/components/jobs/field-notes-wizard";
import { FormSkeleton } from "@/components/ui/skeletons";
import { getCurrentUser } from "@/lib/auth";
import { getAnalyzer } from "@/lib/field-notes/analyzer";
import { REPORT_STATUSES } from "@/lib/field-notes/config";
import { formatCurrency } from "@/lib/format";
import { getJobForNotes } from "@/lib/jobs/queries";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Field notes" };

type Props = { params: Promise<{ id: string }> };

export default function FieldNotesPage({ params }: Props) {
  return (
    <AppShell>
      <Suspense fallback={<FormSkeleton />}>
        <Content params={params} />
      </Suspense>
    </AppShell>
  );
}

function BackLink() {
  return (
    <Link
      href="/"
      className="text-sm text-muted underline-offset-2 hover:underline"
    >
      Back to jobs
    </Link>
  );
}

async function Content({ params }: Props) {
  await connection();

  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();

  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const supabase = await createClient();
  const job = await getJobForNotes(supabase, id);
  if (!job) notFound();

  const hasReport = job.field_notes !== null;
  const canWrite = REPORT_STATUSES.includes(job.status);
  const analyzer = getAnalyzer();

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <BackLink />
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">
          Field notes
        </h1>
        <p className="text-sm text-muted">
          {job.title}
          {job.customers ? ` · ${job.customers.name}` : ""}
        </p>
      </div>

      {hasReport ? (
        <section className="space-y-4 rounded-lg border border-line bg-surface p-5">
          <h2 className="font-medium">Saved report</h2>
          <div>
            <h3 className="text-xs text-muted">Notes</h3>
            <p className="whitespace-pre-wrap text-sm">{job.field_notes}</p>
          </div>
          <div>
            <h3 className="text-xs text-muted">Summary for the customer</h3>
            <p className="text-sm">{job.customer_summary}</p>
          </div>
          <div>
            <h3 className="text-xs text-muted">Costs</h3>
            <ul className="divide-y divide-line text-sm">
              {job.job_costs.map((cost, index) => (
                <li key={index} className="flex justify-between gap-3 py-1.5">
                  <span>
                    {cost.description}
                    <span className="text-muted">
                      {" "}
                      × {cost.quantity} at {formatCurrency(cost.unit_cost)}
                    </span>
                  </span>
                  <span className="tabular-nums">
                    {formatCurrency(cost.quantity * cost.unit_cost)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : canWrite ? (
        <FieldNotesWizard
          jobId={job.id}
          providerName={analyzer.name}
          simulated={analyzer.simulated}
        />
      ) : (
        <p className="rounded-lg border border-line bg-surface p-5 text-sm">
          Start the job first. Field notes can be written while the job is in
          progress or after it is done.
        </p>
      )}
    </div>
  );
}

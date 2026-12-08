import type { JobStatus } from "@/lib/jobs/status";

// Hourly rate used to price the technician's time in a field report.
export const LABOR_RATE_USD = 45;

// A report can be written while the job is running or after it is done.
export const REPORT_STATUSES: readonly JobStatus[] = ["in_progress", "done"];

export const MIN_NOTES_LENGTH = 10;
export const MAX_NOTES_LENGTH = 4000;

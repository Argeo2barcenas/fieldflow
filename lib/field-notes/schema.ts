import { z } from "zod";
import { MAX_NOTES_LENGTH, MIN_NOTES_LENGTH } from "./config";

// The structured report. Every analyzer (the demo parser today, an LLM
// later) must return this shape, and it is validated again before saving.
export const materialSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Every item needs a description.")
    .max(120, "An item description is too long (120 characters max)."),
  quantity: z
    .number("Quantity must be a number.")
    .positive("Quantity must be greater than 0.")
    .max(10_000, "Quantity is too high."),
  unitCost: z
    .number("Unit cost must be a number.")
    .min(0, "Unit cost cannot be negative.")
    .max(100_000, "Unit cost is too high."),
});

export const fieldReportSchema = z.object({
  materials: z.array(materialSchema).max(30, "Too many items (30 max)."),
  laborHours: z
    .number("Hours must be a number.")
    .min(0, "Hours cannot be negative.")
    .max(100, "Hours are too high.")
    .nullable(),
  customerSummary: z
    .string()
    .trim()
    .min(1, "Write a short summary for the customer.")
    .max(1000, "The summary is too long (1000 characters max)."),
});
export type FieldReport = z.infer<typeof fieldReportSchema>;
export type Material = z.infer<typeof materialSchema>;

export const notesSchema = z
  .string()
  .trim()
  .min(MIN_NOTES_LENGTH, "Write at least a few words about the work.")
  .max(MAX_NOTES_LENGTH, `Notes are too long (${MAX_NOTES_LENGTH} characters max).`);

export const analyzeInputSchema = z.object({
  jobId: z.uuid(),
  notes: notesSchema,
});

export const saveInputSchema = z.object({
  jobId: z.uuid(),
  notes: notesSchema,
  report: fieldReportSchema,
});

import { LABOR_RATE_USD } from "./config";
import type { FieldReport } from "./schema";

const round2 = (value: number) => Math.round(value * 100) / 100;

// One row of the job_costs table.
export type CostLine = {
  kind: "material" | "labor";
  description: string;
  quantity: number;
  unit_cost: number;
};

export function reportCostLines(report: FieldReport): CostLine[] {
  const lines: CostLine[] = report.materials.map((item) => ({
    kind: "material",
    description: item.description.trim(),
    quantity: item.quantity,
    unit_cost: round2(item.unitCost),
  }));

  if (report.laborHours !== null && report.laborHours > 0) {
    lines.push({
      kind: "labor",
      description: "Technician labor",
      quantity: report.laborHours,
      unit_cost: LABOR_RATE_USD,
    });
  }
  return lines;
}

export function reportTotals(report: FieldReport) {
  const materials = round2(
    report.materials.reduce(
      (sum, item) => sum + round2(item.quantity * item.unitCost),
      0,
    ),
  );
  const labor = round2((report.laborHours ?? 0) * LABOR_RATE_USD);
  return { materials, labor, total: round2(materials + labor) };
}

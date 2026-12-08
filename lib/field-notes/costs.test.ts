import { describe, expect, it } from "vitest";
import { reportCostLines, reportTotals } from "./costs";
import type { FieldReport } from "./schema";

const report: FieldReport = {
  materials: [
    { description: "Faucet cartridge", quantity: 1, unitCost: 12.5 },
    { description: "Supply line", quantity: 2, unitCost: 8.25 },
  ],
  laborHours: 1.5,
  customerSummary: "Replaced the cartridge.",
};

describe("reportTotals", () => {
  it("adds materials and labor at the shop rate", () => {
    expect(reportTotals(report)).toEqual({
      materials: 29,
      labor: 67.5,
      total: 96.5,
    });
  });

  it("handles a report without labor", () => {
    expect(reportTotals({ ...report, laborHours: null }).labor).toBe(0);
  });
});

describe("reportCostLines", () => {
  it("returns one line per part plus one for labor", () => {
    const lines = reportCostLines(report);
    expect(lines).toHaveLength(3);
    expect(lines[2]).toEqual({
      kind: "labor",
      description: "Technician labor",
      quantity: 1.5,
      unit_cost: 45,
    });
  });

  it("skips the labor line when there are no hours", () => {
    expect(reportCostLines({ ...report, laborHours: 0 })).toHaveLength(2);
    expect(reportCostLines({ ...report, laborHours: null })).toHaveLength(2);
  });
});

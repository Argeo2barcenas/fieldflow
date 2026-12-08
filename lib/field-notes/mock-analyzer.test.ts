import { describe, expect, it } from "vitest";
import { mockAnalyzer, parseLaborHours, parseMaterials } from "./mock-analyzer";
import { EVAL_CASES, evaluateAnalyzer } from "./eval";
import { fieldReportSchema } from "./schema";

describe("parseLaborHours", () => {
  it("reads hours and minutes", () => {
    expect(parseLaborHours("Worked 1.5 hours")).toBe(1.5);
    expect(parseLaborHours("90 minutes")).toBe(1.5);
    expect(parseLaborHours("2h")).toBe(2);
  });

  it("adds up several mentions", () => {
    expect(parseLaborHours("1 hour on site, 30 min cleanup")).toBe(1.5);
  });

  it("returns null when there is no time", () => {
    expect(parseLaborHours("Customer not home")).toBeNull();
  });
});

describe("parseMaterials", () => {
  it("understands a unit price", () => {
    expect(parseMaterials("Used 2 supply lines at $8 each")).toEqual([
      { description: "Supply lines", quantity: 2, unitCost: 8 },
    ]);
  });

  it("divides a total price among the units", () => {
    expect(parseMaterials("2 x P-trap $13.50")).toEqual([
      { description: "P-trap", quantity: 2, unitCost: 6.75 },
    ]);
  });

  it("does not treat labor as a material", () => {
    expect(parseMaterials("Labor 2 hours at $45")).toEqual([]);
  });

  it("keeps decimals and thousands in prices", () => {
    expect(parseMaterials("Water heater $1,200.50")[0]?.unitCost).toBe(1200.5);
  });
});

describe("mockAnalyzer", () => {
  it("is marked as simulated so the UI can say so", () => {
    expect(mockAnalyzer.simulated).toBe(true);
  });

  it("always returns a report that passes validation", async () => {
    for (const testCase of EVAL_CASES) {
      const report = await mockAnalyzer.analyze(testCase.notes, {
        jobTitle: "Fix leaking kitchen faucet",
      });
      expect(fieldReportSchema.safeParse(report).success).toBe(true);
    }
  });

  it("mentions the job and the parts in the customer summary", async () => {
    const report = await mockAnalyzer.analyze(
      "Replaced faucet cartridge $12.50. Worked 1.5 hours.",
      { jobTitle: "Fix leaking kitchen faucet" },
    );
    expect(report.customerSummary).toContain("Fix leaking kitchen faucet");
    expect(report.customerSummary).toContain("faucet cartridge");
    expect(report.customerSummary).toContain("1.5 hours");
  });
});

describe("evaluation set", () => {
  it("scores 100% on the documented patterns (regression gate)", async () => {
    const result = await evaluateAnalyzer(mockAnalyzer);
    expect(result.failures).toEqual([]);
    expect(result.passed).toBe(result.total);
  });
});

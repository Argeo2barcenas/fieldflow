import type { NotesAnalyzer } from "./analyzer";

// A small set of labelled examples. The same cases are used to check any
// analyzer: the demo parser today and the LLM later, so quality changes can
// be measured instead of guessed.
export type EvalCase = {
  name: string;
  notes: string;
  expected: {
    materials: { description: string; quantity: number; unitCost: number }[];
    laborHours: number | null;
  };
};

export const EVAL_CASES: EvalCase[] = [
  {
    name: "single part and hours",
    notes: "Replaced faucet cartridge $12.50. Worked 1.5 hours.",
    expected: {
      materials: [{ description: "faucet cartridge", quantity: 1, unitCost: 12.5 }],
      laborHours: 1.5,
    },
  },
  {
    name: "unit price and minutes",
    notes: "Used 2 supply lines at $8 each. Labor 90 minutes.",
    expected: {
      materials: [{ description: "supply lines", quantity: 2, unitCost: 8 }],
      laborHours: 1.5,
    },
  },
  {
    name: "several parts in one note",
    notes: "Installed new exhaust fan $85, duct and fittings $32.50. Took 3 hours.",
    expected: {
      materials: [
        { description: "exhaust fan", quantity: 1, unitCost: 85 },
        { description: "duct and fittings", quantity: 1, unitCost: 32.5 },
      ],
      laborHours: 3,
    },
  },
  {
    name: "no parts needed",
    notes: "Fixed the opener. No parts needed. 45 minutes on site.",
    expected: { materials: [], laborHours: 0.75 },
  },
  {
    name: "total price for several units",
    notes: "2 x P-trap $13.50; 1 hr",
    expected: {
      materials: [{ description: "p-trap", quantity: 2, unitCost: 6.75 }],
      laborHours: 1,
    },
  },
  {
    name: "price per foot",
    notes: "Bought 3 feet of copper pipe at $4 per foot. 2 hours.",
    expected: {
      materials: [{ description: "copper pipe", quantity: 3, unitCost: 4 }],
      laborHours: 2,
    },
  },
  {
    name: "two parts joined by 'and'",
    notes: "Replaced thermostat $45 and gasket $3.25. Worked 2.5 hrs",
    expected: {
      materials: [
        { description: "thermostat", quantity: 1, unitCost: 45 },
        { description: "gasket", quantity: 1, unitCost: 3.25 },
      ],
      laborHours: 2.5,
    },
  },
  {
    name: "nothing to extract",
    notes: "Customer was not home, rescheduled.",
    expected: { materials: [], laborHours: null },
  },
];

export type EvalResult = { total: number; passed: number; failures: string[] };

// Fraction of cases where parts (description, quantity, unit cost) and hours
// all match exactly.
export async function evaluateAnalyzer(
  analyzer: NotesAnalyzer,
  cases: EvalCase[] = EVAL_CASES,
): Promise<EvalResult> {
  const failures: string[] = [];

  for (const testCase of cases) {
    const report = await analyzer.analyze(testCase.notes, { jobTitle: "Test job" });

    const actual = report.materials.map((item) => ({
      description: item.description.toLowerCase(),
      quantity: item.quantity,
      unitCost: item.unitCost,
    }));
    const sameMaterials =
      JSON.stringify(actual) === JSON.stringify(testCase.expected.materials);
    const sameHours = report.laborHours === testCase.expected.laborHours;

    if (!sameMaterials || !sameHours) failures.push(testCase.name);
  }

  return { total: cases.length, passed: cases.length - failures.length, failures };
}

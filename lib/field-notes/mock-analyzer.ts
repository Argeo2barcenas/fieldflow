import type { NotesAnalyzer } from "./analyzer";
import type { FieldReport, Material } from "./schema";

// A deterministic stand-in for the real model. It understands simple English
// notes such as:
//   "Replaced faucet cartridge $12.50. Used 2 supply lines at $8 each. 1.5 hours."
// Anything else is returned empty so the reviewer can fill it in by hand.

const HOURS = /(\d+(?:[.,]\d+)?)\s*(hours?|hrs?|h|minutes?|mins?)\b/i;
const HOURS_GLOBAL = new RegExp(HOURS.source, "gi");
const PRICE = /\$\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)/;
const PRICE_GLOBAL = new RegExp(PRICE.source, "g");

const round2 = (value: number) => Math.round(value * 100) / 100;

export function parseLaborHours(notes: string): number | null {
  let total = 0;
  let found = false;
  for (const match of notes.matchAll(HOURS_GLOBAL)) {
    const amount = Number(match[1].replace(",", "."));
    const isMinutes = match[2].toLowerCase().startsWith("m");
    total += isMinutes ? amount / 60 : amount;
    found = true;
  }
  return found ? round2(total) : null;
}

function splitClauses(notes: string): string[] {
  const clauses = notes
    .split(/(?:\.\s+|\.$|;|\n|,\s+)/)
    .map((clause) => clause.trim())
    .filter(Boolean);

  // "thermostat $45 and gasket $3.25" holds two items.
  return clauses.flatMap((clause) =>
    (clause.match(PRICE_GLOBAL)?.length ?? 0) >= 2
      ? clause.split(/\band\b/i).map((part) => part.trim())
      : [clause],
  );
}

const FILLER =
  /\b(replaced|installed|used|bought|purchased|added|new|for|at|each|per|apiece|ea|x|total|cost|costs|of|the|a|an|ft|feet|foot|pcs?|pieces?|units?)\b/gi;

function parseMaterial(clause: string): Material | null {
  if (HOURS.test(clause)) return null; // labor, not a material
  const priceMatch = PRICE.exec(clause);
  if (!priceMatch) return null;

  const price = Number(priceMatch[1].replaceAll(",", ""));
  const rest = clause.replace(PRICE, " ");

  const quantityMatch = /(?:^|\s)(\d+(?:\.\d+)?)(?=\s|x|$)/i.exec(rest);
  const quantity = quantityMatch ? Number(quantityMatch[1]) : 1;
  const safeQuantity = quantity > 0 ? quantity : 1;

  // "$8 each" / "at $8" is a unit price; otherwise the price is the total.
  const isUnitPrice =
    /\b(each|per|apiece|ea)\b/i.test(clause) || /\bat\s*\$/i.test(clause);
  const unitCost = isUnitPrice ? price : round2(price / safeQuantity);

  const description = rest
    .replace(quantityMatch ? quantityMatch[1] : "", " ")
    .replace(FILLER, " ")
    .replace(/[()\-–:,]+(\s|$)/g, " ")
    .replace(/^\W+|\W+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!description) return null;

  return {
    description: description.charAt(0).toUpperCase() + description.slice(1),
    quantity: safeQuantity,
    unitCost,
  };
}

export function parseMaterials(notes: string): Material[] {
  return splitClauses(notes)
    .map(parseMaterial)
    .filter((item): item is Material => item !== null);
}

function buildSummary(
  jobTitle: string,
  materials: Material[],
  laborHours: number | null,
): string {
  const parts = [`Work completed: ${jobTitle}.`];
  if (materials.length > 0) {
    parts.push(
      `Parts used: ${materials.map((item) => item.description.toLowerCase()).join(", ")}.`,
    );
  }
  if (laborHours !== null && laborHours > 0) {
    parts.push(
      `Time on site: ${laborHours} ${laborHours === 1 ? "hour" : "hours"}.`,
    );
  }
  return parts.join(" ");
}

export const mockAnalyzer: NotesAnalyzer = {
  name: "Demo parser",
  simulated: true,
  async analyze(notes, context): Promise<FieldReport> {
    const materials = parseMaterials(notes);
    const laborHours = parseLaborHours(notes);
    return {
      materials,
      laborHours,
      customerSummary: buildSummary(context.jobTitle, materials, laborHours),
    };
  },
};

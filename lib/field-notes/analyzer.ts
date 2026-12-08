import { mockAnalyzer } from "./mock-analyzer";
import type { FieldReport } from "./schema";

// Turns a technician's free-text notes into a structured draft report.
// Implementations: the demo parser (today) and an LLM-backed one (next step).
export interface NotesAnalyzer {
  readonly name: string;
  // True while the analysis is NOT done by a real model. The UI shows it.
  readonly simulated: boolean;
  analyze(notes: string, context: { jobTitle: string }): Promise<FieldReport>;
}

export function getAnalyzer(): NotesAnalyzer {
  // The real model will be selected here (for example from an environment
  // variable) once an API key is available.
  return mockAnalyzer;
}

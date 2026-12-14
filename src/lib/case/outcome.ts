import type { PsaResult } from "../psa";

export interface Cite {
  /** Short legal citation, e.g. "N.J.S.A. 2A:162-19". */
  cite: string;
  url: string;
  /** For documents (not laws or cases): APA author, title and date. */
  doc?: { author: string; title: string; published: string | null };
}

/** Where the state's own rules point for this case, from most to least restrictive. */
export type Path =
  | "detention-presumed" // the law presumes detention; the person must rebut it
  | "detention-possible" // the prosecutor can ask to hold without bail
  | "money-bail-possible" // the court may set money bail; held if they can't pay
  | "release-conditions" // released, possibly with conditions/monitoring; no money bail
  | "release-required"; // the law requires release (no money bail, no detention)

export const PATH_LABEL: Record<Path, string> = {
  "detention-presumed": "Detention presumed",
  "detention-possible": "Detention possible",
  "money-bail-possible": "Money bail possible",
  "release-conditions": "Release, conditions likely",
  "release-required": "Release required",
};

export interface Step {
  stage: string;
  text: string;
  cites?: Cite[];
}

export interface StateOutcome {
  code: string;
  name: string;
  /** One line on how the state's system works. */
  system: string;
  path: Path;
  headline: string;
  /** Can the person stay in jail only because they can't afford bail? */
  heldForMoney: "yes" | "no" | "possible" | "rare";
  /** Can the person be held with no way to buy release? */
  heldWithoutBail: "yes" | "no" | "possible";
  steps: Step[];
  psa?: { result: PsaResult; recommendation: string; cites: Cite[] };
  caveats: string[];
}

export interface StateRules {
  code: string;
  name: string;
  /** What the research could not confirm, shown with every result. */
  gaps: string[];
  asOf: string;
  evaluate: (c: import("./types").CaseFacts) => StateOutcome;
}

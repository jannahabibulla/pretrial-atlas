import type { Cite } from "../outcome";

/** A rule that applies to the case, applies only if a detail we don't capture holds ("maybe"), or doesn't. */
export interface Hit {
  sure: boolean;
  text: string;
  cites: Cite[];
}

export const sure = (text: string, ...cites: Cite[]): Hit => ({ sure: true, text, cites });
export const maybe = (text: string, ...cites: Cite[]): Hit => ({ sure: false, text, cites });

export const list = (hits: Hit[]) => hits.map((h) => (h.sure ? h.text : `${h.text} (depends on the exact charge)`)).join("; ");
export const citesOf = (hits: Hit[]) => {
  const seen = new Map<string, Cite>();
  for (const h of hits) for (const c of h.cites) seen.set(c.cite, c);
  return [...seen.values()];
};

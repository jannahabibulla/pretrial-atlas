import { DEFAULT_INPUTS, type PsaInputs } from "../psa";

/** Facts about the most serious charge, in a vocabulary every state's rules are mapped onto. */
export const CHARGE_TAGS = {
  capital_or_murder: "Murder or capital offense",
  life_sentence_possible: "Could carry a life sentence",
  violent: "Violent offense (bodily injury, threat or weapon use)",
  sex_offense: "Sex offense",
  domestic_violence: "Domestic or family violence",
  firearm: "Involves a firearm",
  protective_order_violation: "Violation of a protective order",
  witness_intimidation: "Witness or victim intimidation",
  dui: "DUI / DWI",
  drug_distribution: "Drug sale or trafficking",
  drug_possession: "Drug possession",
  property: "Property offense (theft, burglary, etc.)",
} as const;
export type ChargeTag = keyof typeof CHARGE_TAGS;

export interface CaseFacts {
  /** Case reference chosen by the user. Never a name. */
  reference: string;
  homeState: string;
  /** Most serious charge, as written in the charging document. */
  charge: string;
  level: "felony" | "misdemeanor";
  tags: ChargeTag[];
  onProbationOrParole: boolean;
  /** PSA factors. `pendingCharge` doubles as "on pretrial release when arrested"; `currentViolent` follows the violent tag. */
  psa: PsaInputs;
}

export const DEFAULT_CASE: CaseFacts = {
  reference: "",
  homeState: "KY",
  charge: "",
  level: "felony",
  tags: [],
  onProbationOrParole: false,
  psa: DEFAULT_INPUTS,
};

export const has = (c: CaseFacts, ...tags: ChargeTag[]) => tags.some((t) => c.tags.includes(t));
/** Keeps the PSA "current violent offense" factor in step with the violent tag. */
export function withTags(c: CaseFacts, tags: ChargeTag[]): CaseFacts {
  const violent = tags.some((t) => t === "violent" || t === "capital_or_murder");
  return { ...c, tags, psa: { ...c.psa, currentViolent: violent } };
}

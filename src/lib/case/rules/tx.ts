import type { Cite, StateOutcome, StateRules, Step } from "../outcome";
import { has, type CaseFacts } from "../types";
import { citesOf, list, maybe, sure, type Hit } from "./helpers";

const C = (cite: string, url: string): Cite => ({ cite, url });
const CN = "https://statutes.capitol.texas.gov/Docs/CN/htm/CN.1.htm";
const CR17 = "https://statutes.capitol.texas.gov/Docs/CR/htm/CR.17.htm";
const S11 = C("Tex. Const. art. I, § 11", `${CN}#1.11`);
const S11a = C("Tex. Const. art. I, § 11a", `${CN}#1.11a`);
const S11c = C("Tex. Const. art. I, § 11c; Tex. Code Crim. Proc. art. 17.152", `${CR17}#17.152`);
const S11d = C("Tex. Const. art. I, § 11d (adopted Nov. 4, 2025)", `${CN}#1.11d`);
const A17028 = C("Tex. Code Crim. Proc. art. 17.028", `${CR17}#17.028`);
const A1715 = C("Tex. Code Crim. Proc. art. 17.15", `${CR17}#17.15`);
const A1703 = C("Tex. Code Crim. Proc. art. 17.03(b-2), (b-3)", `${CR17}#17.03`);
const A1721 = C("Tex. Code Crim. Proc. art. 17.21(b)", `${CR17}#17.21`);
const A17021 = C("Tex. Code Crim. Proc. art. 17.021", `${CR17}#17.021`);
const A17151 = C("Tex. Code Crim. Proc. art. 17.151", `${CR17}#17.151`);
const A1517 = C("Tex. Code Crim. Proc. art. 15.17", "https://statutes.capitol.texas.gov/Docs/CR/htm/CR.15.htm#15.17");
const A1406 = C("Tex. Code Crim. Proc. art. 14.06", "https://statutes.capitol.texas.gov/Docs/CR/htm/CR.14.htm#14.06");
const A17291 = C("Tex. Code Crim. Proc. art. 17.291", `${CR17}#17.291`);
const A4401 = C("Tex. Code Crim. Proc. art. 44.01(a)(7)", "https://statutes.capitol.texas.gov/Docs/CR/htm/CR.44.htm#44.01");

/** Ways the Texas Constitution allows bail to be denied, mapped onto the case. */
function denial(c: CaseFacts): Hit[] {
  const felony = c.level === "felony";
  const hits: Hit[] = [];
  if (has(c, "capital_or_murder")) {
    hits.push(sure("murder or capital murder is a § 11d offense: bail must be denied if the state proves bail can't prevent flight (preponderance) or protect safety (clear and convincing)", S11d));
    hits.push(maybe("capital offense where the proof is evident, § 11", S11));
  }
  if (felony && has(c, "violent") && !has(c, "capital_or_murder"))
    hits.push(maybe("aggravated assault (serious injury or a weapon), aggravated kidnapping or aggravated robbery are § 11d offenses", S11d));
  if (felony && has(c, "sex_offense")) hits.push(maybe("aggravated sexual assault or indecency with a child is a § 11d offense", S11d));
  if (felony && c.psa.priorFelony) hits.push(maybe("felony after two prior sequential felony convictions, § 11a(a)(1)", S11a));
  if (felony && c.psa.pendingCharge) hits.push(maybe("felony while on bail for an indicted felony, § 11a(a)(2)", S11a));
  if (felony && has(c, "firearm") && c.psa.priorFelony) hits.push(maybe("felony using a deadly weapon after a prior felony conviction, § 11a(a)(3)", S11a));
  if (felony && has(c, "violent", "sex_offense") && c.onProbationOrParole)
    hits.push(maybe("violent or sexual felony while under supervision for an earlier felony, § 11a(a)(4)", S11a));
  if (has(c, "protective_order_violation") && has(c, "domestic_violence"))
    hits.push(maybe("violating a family-violence protective order or bond condition, § 11c (preponderance)", S11c));
  return hits;
}

/** "Offense involving violence" under art. 17.03(b-3): no personal bond. Sure for murder; otherwise depends on the exact offense. */
const noPersonalBond = (c: CaseFacts): "sure" | "maybe" | null =>
  has(c, "capital_or_murder") ? "sure" : has(c, "sex_offense") || (has(c, "violent") && c.level === "felony") ? "maybe" : null;

function evaluate(c: CaseFacts): StateOutcome {
  const felony = c.level === "felony";
  const d = denial(c);
  const sureD = d.some((h) => h.sure);
  const npb = noPersonalBond(c);
  const steps: Step[] = [];

  steps.push({
    stage: "Before seeing a judge",
    text: felony
      ? "The person must see a magistrate within 48 hours of arrest. Since September 2025, no one charged with a felony can be released before a magistrate has considered the Public Safety Report (a criminal-history summary)."
      : "Officers may issue a citation instead of arresting for Class C and some Class A/B misdemeanors. Otherwise a sheriff may take bail on a county schedule, or the person sees a magistrate within 48 hours.",
    cites: felony ? [A1517, A1721] : [A1406, A1517],
  });
  steps.push({
    stage: "Risk assessment",
    text: "Texas uses no risk score. The Public Safety Report lists criminal history and is barred by law from including a risk score or a bail recommendation.",
    cites: [A17021],
  });
  steps.push({
    stage: "Bail decision",
    text:
      "The magistrate chooses personal bond (no money up front), cash or surety bond, or denial of bail where the constitution allows it. The law presumes bail or conditions are enough, requires the least restrictive conditions, and requires the magistrate to consider ability to pay." +
      (npb === "sure"
        ? " This charge is an \"offense involving violence\", so personal bond is not allowed: release requires a money bond."
        : npb
          ? " If the exact charge is on the \"offense involving violence\" list (for example aggravated assault, felony family-violence assault, sexual assault, robbery-type offenses), personal bond is not allowed and release requires a money bond."
          : ""),
    cites: npb ? [A17028, A1715, A1703] : [A17028, A1715],
  });
  if (d.length)
    steps.push({
      stage: "Can bail be denied?",
      text: `${sureD ? "Yes" : "Possibly"}: ${list(d)}. Otherwise every person is bailable.${has(c, "capital_or_murder", "violent", "sex_offense") ? " The state may appeal a grant of bail it considers too low in § 11d cases, and the person stays held during the appeal." : ""}`,
      cites: [...citesOf(d), ...(has(c, "capital_or_murder", "violent", "sex_offense") ? [A4401] : [])],
    });
  else
    steps.push({
      stage: "Can bail be denied?",
      text: "No constitutional exception appears to apply, so the person is bailable. If bail is set at an amount they can't pay, they stay in jail.",
      cites: [S11],
    });
  if (has(c, "domestic_violence"))
    steps.push({
      stage: "Family violence",
      text: "After a warrantless family-violence arrest the person is held 4 hours after posting bond, and up to 48 hours if a magistrate finds violence would continue.",
      cites: [A17291],
    });
  steps.push({
    stage: "If held",
    text: "If the state isn't ready for trial, a held person must be released on personal bond or lower bail after 90 days (felony) or 30/15 days (misdemeanor), with exceptions.",
    cites: [A17151],
  });

  return {
    code: "TX",
    name: "Texas",
    system: "Money bail is a standard option; bail can be denied only in constitutional exceptions; no risk score.",
    path: d.length ? "detention-possible" : "money-bail-possible",
    headline: d.length
      ? `${sureD ? "Bail must be denied if the state proves its case" : "Bail could be denied"}; otherwise money bail${npb === "sure" ? " (personal bond not allowed)" : npb ? " (personal bond likely not allowed)" : " or personal bond"}`
      : npb
        ? "Money bond likely required for release (personal bond barred for listed violent offenses)"
        : "Personal bond or money bail; held if bail is set and not paid",
    heldForMoney: npb === "sure" ? "yes" : "possible",
    heldWithoutBail: d.length ? "possible" : "no",
    steps,
    caveats: [
      "Texas has no statewide bail schedule amounts in law; amounts vary by county and magistrate.",
      "The \"offense involving violence\" list in art. 17.03(b-3) is specific; check the exact Penal Code section.",
    ],
  };
}

export const TX: StateRules = {
  code: "TX",
  name: "Texas",
  asOf: "2026-12",
  gaps: [
    "No statute yet sets procedures or a hearing deadline for the 2025 § 11d bail-denial amendment.",
    "§ 11a's \"two prior felonies\" rule is approximated from \"prior felony conviction\".",
  ],
  evaluate,
};

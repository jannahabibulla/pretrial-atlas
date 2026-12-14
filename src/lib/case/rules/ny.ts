import type { Cite, StateOutcome, StateRules, Step } from "../outcome";
import { has, type CaseFacts } from "../types";
import { citesOf, list, maybe, sure, type Hit } from "./helpers";

const C = (cite: string, url: string): Cite => ({ cite, url });
const CPL51010 = C("N.Y. CPL 510.10", "https://www.nysenate.gov/legislation/laws/CPL/510.10");
const CPL53020 = C("N.Y. CPL 530.20", "https://www.nysenate.gov/legislation/laws/CPL/530.20");
const CPL52010 = C("N.Y. CPL 520.10", "https://www.nysenate.gov/legislation/laws/CPL/520.10");
const CPL53060 = C("N.Y. CPL 530.60", "https://www.nysenate.gov/legislation/laws/CPL/530.60");
const CPL18080 = C("N.Y. CPL 180.80", "https://www.nysenate.gov/legislation/laws/CPL/180.80");
const CPL3030 = C("N.Y. CPL 30.30", "https://www.nysenate.gov/legislation/laws/CPL/30.30");
const CPL51045 = C("N.Y. CPL 510.45", "https://www.nysenate.gov/legislation/laws/CPL/510.45");
const CPL15020 = C("N.Y. CPL 150.20", "https://www.nysenate.gov/legislation/laws/CPL/150.20");
const MAXIAN = C("People ex rel. Maxian v. Brown, 77 N.Y.2d 422 (1991)", "https://www.law.cornell.edu/nyctap/I91_0035.htm");
const CJA: Cite = { ...C("NYC Criminal Justice Agency, Release Assessment bench card (2026)", "https://www.nycja.org/assets/CJA-RA-Bench-Card-2026.pdf"), doc: { author: "New York City Criminal Justice Agency", title: "Release assessment bench card", published: "2026-03-02" } };

/** CPL 510.10(4)(a)-(u) "qualifying offenses", mapped onto the case's tags. */
function qualifying(c: CaseFacts): Hit[] {
  const felony = c.level === "felony";
  const hits: Hit[] = [];
  if (felony && has(c, "violent"))
    hits.push(maybe("violent felony offense listed in Penal Law 70.02, para. (a); robbery 2nd under 160.10(1) and most burglary 2nd charges are excluded", CPL51010));
  if (has(c, "witness_intimidation")) hits.push(sure("witness intimidation or tampering, paras. (b)-(c)", CPL51010));
  if (has(c, "capital_or_murder")) hits.push(sure("a crime alleged to have caused a death, or a class A felony, paras. (d), (j)", CPL51010));
  else if (felony && has(c, "life_sentence_possible")) hits.push(maybe("class A felony, para. (d)", CPL51010));
  if (has(c, "sex_offense")) hits.push(maybe("felony sex offense (PL 70.80) or Article 130 sex offense, para. (e)", CPL51010));
  if (has(c, "protective_order_violation") && has(c, "domestic_violence"))
    hits.push(maybe("criminal contempt of an order of protection for a family or household member, para. (h)", CPL51010));
  if (has(c, "domestic_violence") && has(c, "violent"))
    hits.push(maybe("strangulation, obstruction of breathing or unlawful imprisonment 1st against a family member, para. (k)", CPL51010));
  if (has(c, "firearm") && felony) hits.push(maybe("listed firearm offense (para. (u)) or a weapon felony on the PL 70.02 violent list (para. (a))", CPL51010));
  if (has(c, "drug_distribution") && felony) hits.push(maybe("class A-I drug felony, para. (d)", CPL51010));
  if (c.onProbationOrParole && felony) hits.push(maybe("felony committed while on probation or post-release supervision, para. (r)", CPL51010));
  if (felony && c.psa.priorFelony) hits.push(maybe("felony by a persistent felony offender (usually 2+ prior felonies with prison terms), para. (s)", CPL51010));
  if (c.psa.pendingCharge && has(c, "violent", "property", "firearm"))
    hits.push(maybe("new harm-to-person-or-property charge while on release for another harm charge, para. (t)", CPL51010));
  return hits;
}

function evaluate(c: CaseFacts): StateOutcome {
  const q = qualifying(c);
  const sureQ = q.some((h) => h.sure);
  const felony = c.level === "felony";
  const steps: Step[] = [];

  steps.push({
    stage: "Before seeing a judge",
    text: felony
      ? "Police must hold a person charged with a class A-D felony for arraignment. Arraignment more than 24 hours after arrest is presumed unnecessary delay."
      : "For most misdemeanors and class E felonies, police must give an appearance ticket and let the person go, unless an exception applies (for example a missed court date in the last 2 years, an outstanding warrant, a family-offense charge, or a sex offense).",
    cites: felony ? [CPL15020, MAXIAN] : [CPL15020],
  });

  if (!q.length) {
    steps.push({
      stage: "Arraignment",
      text: "None of the charges is a \"qualifying offense\". The judge must release the person on their own recognizance, or with non-monetary conditions (such as supervised release) if that is needed to make sure they come back to court. Money bail and jail without bail are not allowed.",
      cites: [CPL51010, CPL53020],
    });
  } else {
    steps.push({
      stage: "Is it a qualifying offense?",
      text: `${sureQ ? "Yes" : "Possibly"}: ${list(q)}. Only qualifying offenses allow money bail${felony ? " or remand (jail without bail)" : ""}.`,
      cites: citesOf(q),
    });
    steps.push({
      stage: "Arraignment",
      text:
        "The judge may still release the person. The only question the law allows is whether they are a flight risk; New York has no detention for dangerousness. " +
        `If bail is set, the judge must consider ability to pay and offer at least three forms, one of them an unsecured or partially secured bond.${felony ? " Remand without bail is available because the qualifying charge is a felony." : " Remand without bail is not available for a misdemeanor."}`,
      cites: [CPL51010, CPL52010, CPL53020],
    });
  }

  steps.push({
    stage: "Risk assessment",
    text: "New York has no statewide risk tool and does not use the PSA. In New York City, the Criminal Justice Agency's Release Assessment (court appearance only) goes to the judge. Any tool used must be validated, checked for bias and shared with the defense.",
    cites: [CPL51045, CJA],
  });
  steps.push({
    stage: "If held",
    text: "On a felony complaint, a person held without a grand jury vote or preliminary hearing must be released after 120 hours (144 with a weekend or holiday). If the prosecution isn't ready for trial, a held person must be released after 90 days (felony) or 30/15 days (misdemeanor); homicide charges are excluded.",
    cites: [CPL18080, CPL3030],
  });
  if (c.psa.pendingCharge && felony)
    steps.push({
      stage: "Already on release",
      text: "Release on the earlier felony case can be revoked after a hearing if there is reasonable cause to believe the person committed a class A or violent felony, or intimidated a witness, while released.",
      cites: [CPL53060],
    });

  const path = !q.length ? "release-required" : felony ? "detention-possible" : "money-bail-possible";
  return {
    code: "NY",
    name: "New York",
    system: "Money bail and remand only for listed \"qualifying offenses\"; flight risk is the only question; no statewide risk tool.",
    path,
    headline: !q.length
      ? "Release required: recognizance or non-monetary conditions"
      : `${sureQ ? "Qualifying offense" : "Possibly a qualifying offense"}: judge may set bail${felony ? " or remand" : ""}, or release`,
    heldForMoney: q.length ? "possible" : "no",
    heldWithoutBail: q.length && felony ? "possible" : "no",
    steps,
    caveats: [
      "Whether a charge is a qualifying offense turns on the exact Penal Law section. Check it against CPL 510.10(4).",
      "Judges keep discretion: a qualifying offense allows bail but doesn't require it.",
    ],
  };
}

export const NY: StateRules = {
  code: "NY",
  name: "New York",
  asOf: "2026-12",
  gaps: [
    "Statute text was read through summaries and short quotes; Penal Law 70.02 (the violent felony list) was not checked line by line.",
    "Persistent felony offender status is approximated from \"prior felony conviction\".",
  ],
  evaluate,
};

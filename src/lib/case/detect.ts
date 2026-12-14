import type { CaseFacts, ChargeTag } from "./types";

/** A fact the document reader thinks it found, with the words it found it in. Never applied without the user. */
export interface Suggestion {
  id: string;
  label: string;
  evidence: string;
  apply: (c: CaseFacts) => CaseFacts;
}

const TAG_PATTERNS: [ChargeTag, RegExp][] = [
  ["capital_or_murder", /\b(murder|homicide|capital (offense|murder)|manslaughter)\b/i],
  ["violent", /\b(assault|robbery|kidnapp?ing|strangulation|carjacking|battery|bodily injury|aggravated|menacing|wanton endangerment)\b/i],
  ["sex_offense", /\b(rape|sexual (abuse|assault|misconduct)|sodomy|indecent exposure|child pornography|sexual exploitation)\b/i],
  ["domestic_violence", /\b(domestic (violence|assault|battery)|family violence|dating violence|intimate partner|\bDVO\b|\bEPO\b)\b/i],
  ["firearm", /\b(firearm|handgun|pistol|rifle|shotgun|gun|armed with a deadly weapon)\b/i],
  ["protective_order_violation", /\b(violat\w* (of )?(an? )?(emergency |domestic )?(protective|restraining|no.contact) order)\b/i],
  ["witness_intimidation", /\b(intimidat\w* (a |of )?(a )?(witness|victim|participant)|tampering with (a )?witness)\b/i],
  ["dui", /\b(DUI|DWI|OWI|driving (while|under the) (intoxicated|influence)|operating a motor vehicle under the influence)\b/i],
  ["drug_distribution", /\b(trafficking|distribut\w+|intent to (sell|distribute|deliver)|manufactur\w+ (a )?controlled substance)\b/i],
  ["drug_possession", /\bpossession of (a )?(controlled substance|marijuana|cocaine|heroin|methamphetamine|fentanyl|drug paraphernalia)\b/i],
  ["property", /\b(theft|burglary|shoplifting|larceny|criminal mischief|receiving stolen property|fraudulent use)\b/i],
];

const LABEL: Record<ChargeTag, string> = {
  capital_or_murder: "Murder or capital offense",
  life_sentence_possible: "Could carry a life sentence",
  violent: "Violent offense",
  sex_offense: "Sex offense",
  domestic_violence: "Domestic violence",
  firearm: "Firearm involved",
  protective_order_violation: "Protective order violation",
  witness_intimidation: "Witness intimidation",
  dui: "DUI / DWI",
  drug_distribution: "Drug sale or trafficking",
  drug_possession: "Drug possession",
  property: "Property offense",
};

/** ~200 characters around a match, on one line. */
function around(text: string, index: number, length: number) {
  const start = Math.max(0, index - 90);
  const end = Math.min(text.length, index + length + 90);
  return (start > 0 ? "…" : "") + text.slice(start, end).replace(/\s+/g, " ").trim() + (end < text.length ? "…" : "");
}

function first(text: string, re: RegExp) {
  const m = re.exec(text);
  return m ? { m, evidence: around(text, m.index, m[0].length) } : null;
}

export function ageFrom(dob: Date, on = new Date()) {
  let age = on.getFullYear() - dob.getFullYear();
  const md = on.getMonth() - dob.getMonth();
  if (md < 0 || (md === 0 && on.getDate() < dob.getDate())) age--;
  return age;
}

/** Charge lines: lines naming a statute or counted as a charge. */
const CITATION =
  /\b(KRS\s*\d+[A-Z]?\.\d+|N\.?J\.?S\.?A?\.?\s*2C:\d+-\d+|(N\.?Y\.?\s*)?P(enal)?\.?\s*L(aw)?\.?\s*§?\s*\d+\.\d+|\d+\s*ILCS\s*\d+\/[\d.-]+|(Cal\.?\s*)?(Penal Code|PC)\s*§?\s*\d+(\.\d+)?|Tex\.?\s*Penal Code\s*§?\s*\d+\.\d+)/i;

export function detect(raw: string): Suggestion[] {
  const out: Suggestion[] = [];
  const lines = raw.split(/\n+/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  // One line of text, so phrases split across lines or spaced oddly still match.
  const text = lines.join(" ");

  const dob = first(text, /\b(?:DOB|D\.O\.B\.|date of birth)\s*[:#-]?\s*(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/i);
  if (dob) {
    let y = Number(dob.m[3]);
    if (y < 100) y += y > new Date().getFullYear() % 100 ? 1900 : 2000;
    const age = ageFrom(new Date(y, Number(dob.m[1]) - 1, Number(dob.m[2])));
    if (age >= 10 && age < 100)
      out.push({ id: "age", label: `Age ${age} (from date of birth, as of today)`, evidence: dob.evidence, apply: (c) => ({ ...c, psa: { ...c.psa, age } }) });
  } else {
    const ag = first(text, /\b(?:age\s*[:#]?\s*(\d{2})\b|(\d{2})[- ]year[- ]old)/i);
    if (ag) {
      const age = Number(ag.m[1] ?? ag.m[2]);
      if (age >= 10 && age < 100) out.push({ id: "age", label: `Age ${age}`, evidence: ag.evidence, apply: (c) => ({ ...c, psa: { ...c.psa, age } }) });
    }
  }

  const chargeLine = lines.find((l) => CITATION.test(l) && l.length < 300) ?? lines.find((l) => /^(count|charge)\s*\d*[:.]/i.test(l));
  if (chargeLine) {
    const charge = chargeLine.replace(/^(count|charge)\s*\d*[:.]\s*/i, "").slice(0, 200);
    out.push({ id: "charge", label: `Charge: "${charge}"`, evidence: chargeLine.slice(0, 240), apply: (c) => ({ ...c, charge }) });
  }

  const fel = first(text, /\b(class [A-D] felony|felony|indictable|(first|second|third|fourth)[- ]degree (crime|offense)|capital offense)\b/i);
  const mis = first(text, /\b(class [AB] misdemeanor|misdemeanor|disorderly persons offense|violation)\b/i);
  if (fel) out.push({ id: "level", label: "Felony-level charge", evidence: fel.evidence, apply: (c) => ({ ...c, level: "felony" }) });
  else if (mis) out.push({ id: "level", label: "Misdemeanor-level charge", evidence: mis.evidence, apply: (c) => ({ ...c, level: "misdemeanor" }) });

  for (const [tag, re] of TAG_PATTERNS) {
    const f = first(text, re);
    if (f) out.push({ id: `tag:${tag}`, label: LABEL[tag], evidence: f.evidence, apply: (c) => (c.tags.includes(tag) ? c : { ...c, tags: [...c.tags, tag] }) });
  }

  const ctx: [string, string, RegExp, (c: CaseFacts) => CaseFacts][] = [
    ["probation", "On probation or parole", /\b(on (probation|parole)|probationer|parolee|probation violation|parole violation)\b/i, (c) => ({ ...c, onProbationOrParole: true })],
    ["pending", "Had a pending case / on release when arrested", /\b(pending (case|charge)s?|out on bond|on (pretrial )?release|released on (bond|recognizance) (in|for) (case|another))\b/i, (c) => ({ ...c, psa: { ...c.psa, pendingCharge: true } })],
    ["fta", "Past failure to appear (check how many and when)", /\b(failure to appear|failed to appear|\bFTA\b|bench warrant)\b/i, (c) => ({ ...c, psa: { ...c.psa, ftaRecent: c.psa.ftaRecent || 1 } })],
    ["felony-prior", "Prior felony conviction", /\b(prior felony|previously convicted of a felony|felony conviction|persistent felony offender)\b/i, (c) => ({ ...c, psa: { ...c.psa, priorFelony: true } })],
    ["misd-prior", "Prior misdemeanor conviction", /\b(prior misdemeanor|misdemeanor conviction)\b/i, (c) => ({ ...c, psa: { ...c.psa, priorMisdemeanor: true } })],
    ["incarceration", "Prior sentence to jail or prison", /\b(sentenced to \d+ (days|months|years)|served \d+ (days|months|years)|prior incarceration|prison sentence)\b/i, (c) => ({ ...c, psa: { ...c.psa, priorIncarceration: true } })],
  ];
  for (const [id, label, re, apply] of ctx) {
    const f = first(text, re);
    if (f) out.push({ id, label, evidence: f.evidence, apply });
  }
  return out;
}

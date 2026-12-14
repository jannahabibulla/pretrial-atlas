/**
 * Reads a plain-English data question: which places, which years, which topics.
 * Pure and deterministic, so the same question always gives the same answer.
 */
import { ALL_STATES } from "../state-meta";
import type { Framework } from "../types";

export interface Place {
  state: string;
  /** Sub-state jurisdiction whose metrics carry this key prefix (e.g. "nyc"). */
  sub?: string;
  label: string;
  /** Set when a city was asked for but only statewide figures can stand in. */
  note?: string;
}

export interface Parsed {
  places: Place[];
  from?: number;
  to?: number;
  topics: string[];
  wantsLaw: boolean;
  wantsData: boolean;
  wantsReform: boolean;
  frameworkQuery: Framework | "all" | null;
  wantsCoverage: boolean;
}

/** Sub-state jurisdictions that have their own series (metric keys start with the prefix + "_"). */
export const SUBS: Record<string, { state: string; label: string; words: RegExp }> = {
  // Checked before "nyc" so "outside NYC" isn't read as NYC.
  nonnyc: { state: "NY", label: "New York outside NYC", words: /\b(outside (of )?(nyc|new york city)|upstate( new york)?|rest of (the )?state|non-?nyc)\b/i },
  nyc: { state: "NY", label: "New York City", words: /\b(nyc|new york city|n\.y\.c\.|manhattan|brooklyn|bronx|queens|rikers)\b/i },
  cook: { state: "IL", label: "Cook County", words: /\b(cook county|chicago)\b/i },
  denver: { state: "CO", label: "Denver", words: /\bdenver\b/i },
  baltimore: { state: "MD", label: "Baltimore City", words: /\bbaltimore\b/i },
};

/** Cities without their own series: answered with statewide figures. */
const CITY_TO_STATE: [RegExp, string, string][] = [
  [/\b(los angeles|san francisco|san diego|oakland)\b/i, "CA", "California"],
  [/\b(newark|jersey city|camden|trenton)\b/i, "NJ", "New Jersey"],
  [/\b(philadelphia|pittsburgh)\b/i, "PA", "Pennsylvania"],
  [/\b(houston|dallas|austin|san antonio)\b/i, "TX", "Texas"],
  [/\b(atlanta)\b/i, "GA", "Georgia"],
  [/\b(miami)\b/i, "FL", "Florida"],
  [/\b(boston)\b/i, "MA", "Massachusetts"],
  [/\b(seattle)\b/i, "WA", "Washington"],
  [/\b(detroit)\b/i, "MI", "Michigan"],
  [/\b(albuquerque)\b/i, "NM", "New Mexico"],
  [/\b(louisville)\b/i, "KY", "Kentucky"],
];

// Two-letter codes that are also everyday words, accepted only in capitals.
const WORDLIKE = new Set(["al", "co", "de", "hi", "id", "in", "la", "me", "ma", "mo", "ok", "or", "pa", "oh", "ne", "wa", "ms", "mt", "ga", "sc"]);

const NUMBER_WORDS: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, fifteen: 15, twenty: 20,
};

/** Topic id → words that signal it. */
export const TOPIC_WORDS: Record<string, RegExp> = {
  jail: /\b(jail|jails|incarcerat\w*|locked up|behind bars|in custody|pretrial population|detained population|population)\b/i,
  release: /\b(releas\w*|ror|own recognizance|let out|freed)\b/i,
  bail: /\b(money bail|cash bail|monetary|financial|bond|bail amounts?|bail set|bail)\b/i,
  detention: /\b(detention|detain\w*|held|remand\w*|preventive)\b/i,
  appearance: /\b(appear\w*|fta|failure to appear|show(ed)? up|missed court|court dates?|no.?shows?)\b/i,
  rearrest: /\b(re-?arrest\w*|new crimes?|new criminal|recidivism|public safety|new charges?|new offen[cs]es?|crime while)\b/i,
  volume: /\b(caseload|bookings?|booked|arrests?|volume|how many (cases|defendants|people))\b/i,
};

const LAW_WORDS = /\b(laws?|statut\w*|rules?|legal|legislat\w*|constitution\w*|right to bail|deadlines?|timelines?|how long|hearings?|framework|abolish\w*|eliminat\w*|risk assessment|preventive detention|standard of proof|require\w*)\b/i;
const DATA_WORDS = /\b(data|statistic\w*|numbers?|figures?|rates?|percent\w*|population|trend\w*|charts?|graphs?|over time|years|change[sd]?|compare\w*|comparison|increase\w*|decrease\w*|drop\w*|rise|rose|fell|how many)\b/i;
const REFORM_WORDS = /\b(reforms?|effects?|impact\w*|work(ed|s)?|before and after|after the|since the|policy|policies|SAFE-?T|bail reform|criminal justice reform|humphrey)\b/i;

export function parseQuestion(text: string, latestYear: number): Parsed {
  let rest = ` ${text} `;
  const found: (Place & { at: number })[] = [];
  const lower = rest.toLowerCase();
  let at = 0;
  const add = (p: Place) => {
    if (!found.some((x) => x.state === p.state && x.sub === p.sub)) found.push({ ...p, at });
  };
  /** Remembers where a match sat in the question, so places keep the asker's order. */
  const locate = (re: RegExp) => {
    const m = lower.match(new RegExp(re.source, "i"));
    at = m?.index ?? 9999;
  };

  // Sub-state jurisdictions first, so "New York City" isn't read as the state.
  for (const [sub, s] of Object.entries(SUBS)) {
    if (s.words.test(rest)) {
      locate(s.words);
      add({ state: s.state, sub, label: s.label });
      rest = rest.replace(new RegExp(s.words.source, "gi"), " ");
    }
  }
  for (const [re, code, name] of CITY_TO_STATE) {
    const m = rest.match(re);
    if (m) {
      locate(re);
      add({ state: code, label: name, note: `${capitalize(m[1])} has no city-level series in the site's data, so statewide ${name} figures are used.` });
      rest = rest.replace(new RegExp(re.source, "gi"), " ");
    }
  }
  // Full state names, longest first ("West Virginia" before "Virginia").
  const byLength = [...ALL_STATES].sort((a, b) => b.name.length - a.name.length);
  for (const s of byLength) {
    const re = new RegExp(`\\b${s.name.replace(/ /g, "\\s+")}\\b`, "gi");
    if (re.test(rest)) {
      locate(re);
      add({ state: s.code, label: s.name });
      rest = rest.replace(re, " ");
    }
  }
  // Misspelled state names ("Illonis").
  const words = rest.match(/[A-Za-z]+/g) ?? [];
  const grams = [...words, ...words.slice(1).map((w, i) => `${words[i]} ${w}`)];
  for (const g of grams) {
    if (g.length < 5) continue;
    const s = ALL_STATES.find((st) => {
      const max = st.name.length >= 7 ? 2 : 1;
      return Math.abs(st.name.length - g.length) <= max && levenshtein(st.name.toLowerCase(), g.toLowerCase()) <= max;
    });
    if (s && !/^(new|north|south|west)$/i.test(g)) {
      at = lower.indexOf(g.toLowerCase());
      add({ state: s.code, label: s.name });
    }
  }
  // Two-letter codes: "NJ", "nj", "N.J."
  const shouting = text === text.toUpperCase();
  for (const m of rest.matchAll(/\b([A-Za-z])\.?([A-Za-z])\.?(?=[\s,.;:?!)]|$)/g)) {
    const code = (m[1] + m[2]).toUpperCase();
    const s = ALL_STATES.find((x) => x.code === code);
    if (!s) continue;
    const raw = m[0].replace(/\./g, "");
    const isCaps = raw === raw.toUpperCase();
    if (WORDLIKE.has(code.toLowerCase()) && (!isCaps || shouting)) continue;
    if (!isCaps && raw.length === 2 && !/^[a-z]{2}$/.test(raw)) continue;
    at = m.index ?? 9999;
    add({ state: s.code, label: s.name });
  }
  const places: Place[] = found.sort((a, b) => a.at - b.at).map((p) => ({ state: p.state, sub: p.sub, label: p.label, note: p.note }));

  // Years
  let from: number | undefined;
  let to: number | undefined;
  const q = text.toLowerCase();
  const lastN = q.match(/\b(?:last|past|previous|recent)\s+(\d{1,2}|[a-z]+)\s+years?\b/);
  const decade = /\b(last|past) decade\b/.test(q);
  const range = q.match(/\b((?:19|20)\d{2})\s*(?:-|–|—|to|through|thru|until|and)\s*((?:19|20)\d{2})\b/);
  const since = q.match(/\b(?:since|from|after|starting(?: in)?)\s+((?:19|20)\d{2})\b/);
  const single = q.match(/\b(?:in|for|during)\s+((?:19|20)\d{2})\b/);
  if (lastN || decade) {
    const n = decade ? 10 : Number(lastN![1]) || NUMBER_WORDS[lastN![1]] || 0;
    if (n > 0) {
      from = latestYear - n + 1;
      to = latestYear;
    }
  } else if (range) {
    from = Math.min(Number(range[1]), Number(range[2]));
    to = Math.max(Number(range[1]), Number(range[2]));
  } else if (since) {
    from = Number(since[1]);
  } else if (single) {
    from = to = Number(single[1]);
  }

  const topics = Object.entries(TOPIC_WORDS)
    .filter(([, re]) => re.test(text))
    .map(([id]) => id);
  // "bail" alone usually means the law or release in general, not money-bail rates.
  if (topics.includes("bail") && !/\b(money|cash|monetary|financial|bond|amount|set)\b/i.test(text)) topics.splice(topics.indexOf("bail"), 1);
  if (topics.includes("detention") && /\bpreventive detention\b/i.test(text) && LAW_WORDS.test(text.replace(/preventive detention/gi, ""))) {
    topics.splice(topics.indexOf("detention"), 1);
  }

  let frameworkQuery: Parsed["frameworkQuery"] = null;
  if (/\bwhich states|what states|list (the )?states|how many states\b/i.test(text)) {
    if (/abolish|eliminat|no cash|ended cash|got rid/i.test(text)) frameworkQuery = "no-cash-bail";
    else if (/risk|presumpt/i.test(text)) frameworkQuery = "presumptive-release-risk-based";
    else if (/traditional|still use|rely on (money|cash)/i.test(text)) frameworkQuery = "traditional-money-bail";
    else if (/reform/i.test(text)) frameworkQuery = "money-bail-with-reforms";
    else if (/framework|system|approach/i.test(text)) frameworkQuery = "all";
  }

  return {
    places,
    from,
    to,
    topics,
    wantsLaw: LAW_WORDS.test(text),
    // A topic word alone ("detention hearing deadlines") is a law question unless data is asked for.
    wantsData:
      DATA_WORDS.test(text) ||
      (topics.length > 0 && !LAW_WORDS.test(text)) ||
      from !== undefined ||
      /\b(before and after|effects?|impact\w*|work(ed|s)?)\b/i.test(text),
    wantsReform: REFORM_WORDS.test(text),
    frameworkQuery,
    wantsCoverage: /\b(what data|which data|what (statistics|figures)|coverage|what do you have|what can (you|i) ask)\b/i.test(text),
  };
}

function capitalize(s: string) {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

function levenshtein(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/**
 * Public Safety Assessment (PSA) scoring, transcribed from the factor-weight and
 * scaled-score tables published by Advancing Pretrial Policy & Research (APPR),
 * "How the PSA Works" (https://www.advancingpretrial.org/how-the-psa-works/).
 * Educational simulation only: real PSA scoring uses court records and local definitions.
 */

export const PSA_SOURCE = {
  title: "How the PSA works",
  url: "https://www.advancingpretrial.org/how-the-psa-works/?tab=tab-factor-weights",
  author: "Advancing Pretrial Policy & Research",
};

export interface PsaInputs {
  age: number;
  currentViolent: boolean;
  pendingCharge: boolean;
  priorMisdemeanor: boolean;
  priorFelony: boolean;
  /** Number of prior violent convictions: 0, "1-2" or "3+". */
  priorViolent: 0 | 1 | 3;
  /** Failures to appear in the past 2 years: 0, 1 or "2+". */
  ftaRecent: 0 | 1 | 2;
  ftaOld: boolean;
  priorIncarceration: boolean;
}

export const DEFAULT_INPUTS: PsaInputs = {
  age: 30,
  currentViolent: false,
  pendingCharge: false,
  priorMisdemeanor: false,
  priorFelony: false,
  priorViolent: 0,
  ftaRecent: 0,
  ftaOld: false,
  priorIncarceration: false,
};

export type Outcome = "fta" | "nca" | "nvca";

export interface FactorLine {
  id: string;
  factor: string;
  response: string;
  points: Record<Outcome, number | null>;
  /** Most points the factor can add to each outcome (null = not used for that outcome). */
  max: Record<Outcome, number | null>;
}

/** A prior violent conviction is itself a misdemeanor or felony conviction. */
export const anyPriorConviction = (i: PsaInputs) => i.priorMisdemeanor || i.priorFelony || i.priorViolent > 0;

export function factorLines(i: PsaInputs): FactorLine[] {
  const yn = (b: boolean) => (b ? "Yes" : "No");
  const young22 = i.age <= 22;
  const violentYoung = i.currentViolent && i.age <= 20;
  const conv = anyPriorConviction(i);
  return [
    {
      id: "age",
      factor: "Age at current arrest",
      response: young22 ? "22 or younger" : "23 or older",
      points: { fta: null, nca: young22 ? 2 : 0, nvca: null },
      max: { fta: null, nca: 2, nvca: null },
    },
    {
      id: "currentViolent",
      factor: "Current violent offense",
      response: yn(i.currentViolent),
      points: { fta: null, nca: null, nvca: i.currentViolent ? 2 : 0 },
      max: { fta: null, nca: null, nvca: 2 },
    },
    {
      id: "violentYoung",
      factor: "Current violent offense and 20 years old or younger",
      response: yn(violentYoung),
      points: { fta: null, nca: null, nvca: violentYoung ? 1 : 0 },
      max: { fta: null, nca: null, nvca: 1 },
    },
    {
      id: "pendingCharge",
      factor: "Pending charge at the time of the arrest",
      response: yn(i.pendingCharge),
      points: { fta: i.pendingCharge ? 1 : 0, nca: i.pendingCharge ? 3 : 0, nvca: i.pendingCharge ? 1 : 0 },
      max: { fta: 1, nca: 3, nvca: 1 },
    },
    {
      id: "priorConviction",
      factor: "Prior conviction (misdemeanor or felony)",
      response: yn(conv),
      points: { fta: conv ? 1 : 0, nca: null, nvca: conv ? 1 : 0 },
      max: { fta: 1, nca: null, nvca: 1 },
    },
    {
      id: "priorMisdemeanor",
      factor: "Prior misdemeanor conviction",
      response: yn(i.priorMisdemeanor),
      points: { fta: null, nca: i.priorMisdemeanor ? 1 : 0, nvca: null },
      max: { fta: null, nca: 1, nvca: null },
    },
    {
      id: "priorFelony",
      factor: "Prior felony conviction",
      response: yn(i.priorFelony),
      points: { fta: null, nca: i.priorFelony ? 1 : 0, nvca: null },
      max: { fta: null, nca: 1, nvca: null },
    },
    {
      id: "priorViolent",
      factor: "Prior violent conviction",
      response: i.priorViolent === 0 ? "No" : i.priorViolent === 1 ? "Yes, 1 or 2" : "Yes, 3 or more",
      points: { fta: null, nca: i.priorViolent === 0 ? 0 : i.priorViolent === 1 ? 1 : 2, nvca: i.priorViolent === 0 ? 0 : i.priorViolent === 1 ? 1 : 2 },
      max: { fta: null, nca: 2, nvca: 2 },
    },
    {
      id: "ftaRecent",
      factor: "Prior failure to appear in the past 2 years",
      response: i.ftaRecent === 0 ? "No" : i.ftaRecent === 1 ? "Yes, just 1" : "Yes, 2 or more",
      points: { fta: [0, 2, 4][i.ftaRecent], nca: [0, 1, 2][i.ftaRecent], nvca: null },
      max: { fta: 4, nca: 2, nvca: null },
    },
    {
      id: "ftaOld",
      factor: "Prior failure to appear older than 2 years",
      response: yn(i.ftaOld),
      points: { fta: i.ftaOld ? 1 : 0, nca: null, nvca: null },
      max: { fta: 1, nca: null, nvca: null },
    },
    {
      id: "priorIncarceration",
      factor: "Prior sentence to incarceration",
      response: yn(i.priorIncarceration),
      points: { fta: null, nca: i.priorIncarceration ? 2 : 0, nvca: null },
      max: { fta: null, nca: 2, nvca: null },
    },
  ];
}

/** Raw-to-scaled tables, as published. Each entry: [lowest raw, highest raw, scaled]. */
export const SCALES: Record<Outcome, [number, number, number][]> = {
  fta: [[0, 0, 1], [1, 1, 2], [2, 2, 3], [3, 4, 4], [5, 6, 5], [7, 7, 6]],
  nca: [[0, 0, 1], [1, 2, 2], [3, 4, 3], [5, 6, 4], [7, 8, 5], [9, 13, 6]],
  nvca: [[0, 1, 1], [2, 2, 2], [3, 3, 3], [4, 4, 4], [5, 5, 5], [6, 7, 6]],
};
export const RAW_MAX: Record<Outcome, number> = { fta: 7, nca: 13, nvca: 7 };
/** The violence flag is raised at a scaled NVCA score of 4 or more (4+ raw points). */
export const NVCA_FLAG_FROM = 4;

export const scaled = (o: Outcome, raw: number) => SCALES[o].find(([lo, hi]) => raw >= lo && raw <= hi)![2];

export interface PsaResult {
  lines: FactorLine[];
  raw: Record<Outcome, number>;
  scaled: Record<Outcome, number>;
  violenceFlag: boolean;
}

export function scorePsa(i: PsaInputs): PsaResult {
  const lines = factorLines(i);
  const sum = (o: Outcome) => lines.reduce((t, l) => t + (l.points[o] ?? 0), 0);
  const raw = { fta: sum("fta"), nca: sum("nca"), nvca: sum("nvca") };
  const s = { fta: scaled("fta", raw.fta), nca: scaled("nca", raw.nca), nvca: scaled("nvca", raw.nvca) };
  return { lines, raw, scaled: s, violenceFlag: s.nvca >= NVCA_FLAG_FROM };
}

/** For each input, what the scores would be if just that answer changed (one step at a time). */
export function whatIf(i: PsaInputs) {
  const base = scorePsa(i);
  const variants: { change: string; inputs: PsaInputs }[] = [];
  if (i.age > 22) variants.push({ change: "Age 22 or younger", inputs: { ...i, age: 22 } });
  else variants.push({ change: "Age 23 or older", inputs: { ...i, age: 23 } });
  if (i.age > 20) variants.push({ change: "Age 20 or younger", inputs: { ...i, age: 20 } });
  variants.push({ change: i.currentViolent ? "Current offense not violent" : "Current offense violent", inputs: { ...i, currentViolent: !i.currentViolent } });
  variants.push({ change: i.pendingCharge ? "No pending charge" : "Pending charge at arrest", inputs: { ...i, pendingCharge: !i.pendingCharge } });
  variants.push({ change: i.priorMisdemeanor ? "No prior misdemeanor conviction" : "Prior misdemeanor conviction", inputs: { ...i, priorMisdemeanor: !i.priorMisdemeanor } });
  variants.push({ change: i.priorFelony ? "No prior felony conviction" : "Prior felony conviction", inputs: { ...i, priorFelony: !i.priorFelony } });
  for (const v of [0, 1, 3] as const) if (v !== i.priorViolent) variants.push({ change: `Prior violent convictions: ${["none", "1 or 2", "", "3 or more"][v]}`, inputs: { ...i, priorViolent: v } });
  for (const v of [0, 1, 2] as const) if (v !== i.ftaRecent) variants.push({ change: `FTAs in past 2 years: ${["none", "1", "2 or more"][v]}`, inputs: { ...i, ftaRecent: v } });
  variants.push({ change: i.ftaOld ? "No FTA older than 2 years" : "FTA older than 2 years", inputs: { ...i, ftaOld: !i.ftaOld } });
  variants.push({ change: i.priorIncarceration ? "No prior incarceration sentence" : "Prior sentence to incarceration", inputs: { ...i, priorIncarceration: !i.priorIncarceration } });
  return variants
    .map((v) => {
      const r = scorePsa(v.inputs);
      return {
        change: v.change,
        fta: r.scaled.fta - base.scaled.fta,
        nca: r.scaled.nca - base.scaled.nca,
        flag: r.violenceFlag === base.violenceFlag ? null : r.violenceFlag,
        result: r,
      };
    })
    .filter((v) => v.fta || v.nca || v.flag !== null);
}

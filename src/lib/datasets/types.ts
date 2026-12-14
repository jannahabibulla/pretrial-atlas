export type ColumnType = "number" | "date" | "boolean" | "category" | "text";

export interface ColumnProfile {
  name: string;
  type: ColumnType;
  missing: number;
  distinct: number;
  /** Most common values. Only for low-cardinality columns, so free text and identifiers are never summarized. */
  top?: { value: string; count: number }[];
  min?: number | string;
  max?: number | string;
}

export interface Roles {
  /** Binary outcome under study, e.g. "detained"; `positive` lists values that count as the outcome. */
  outcome?: { column: string; positive: string[]; label?: string } | null;
  /** Characteristics to compare across, e.g. race, sex, age group, county. */
  groups: string[];
  /** Factor held constant when comparing groups, e.g. charge level (Mantel-Haenszel adjustment). */
  control?: string | null;
  /** Reference category per group column (defaults to the largest group). */
  reference?: Record<string, string>;
  /** Event date used for trends, e.g. arrest or booking date. */
  date?: string | null;
  /** Numeric amount compared across groups, e.g. bail amount or days detained. */
  measure?: string | null;
  /** Elapsed time checked against a legal deadline, e.g. arrest → detention hearing within 72 hours. */
  duration?: { start: string; end: string; thresholdHours: number; label?: string } | null;
}

export interface VersionMeta {
  n: number;
  uploadedAt: string;
  fileName: string;
  rowCount: number;
  note?: string;
}

export interface DatasetMeta {
  id: string;
  name: string;
  description?: string;
  organization?: string;
  stateCode?: string | null;
  createdAt: string;
  updatedAt: string;
  versions: VersionMeta[];
  roles: Roles;
  rolesNote?: string;
  findings?: { text: string; generatedAt: string; version: number } | null;
}

export interface StoredVersion {
  columns: string[];
  rows: (string | null)[][];
}

// ---------- analysis output ----------

export interface GroupRate {
  group: string;
  n: number;
  k: number;
  rate: number;
  ciLow: number;
  ciHigh: number;
  /** Rate relative to the reference group (1 = same). */
  ratio: number | null;
  /** Percentage-point difference from the reference group. */
  diffPp: number | null;
  /** Rate ratio vs. reference after holding the control factor constant (Mantel-Haenszel). */
  adjustedRatio?: number | null;
  smallSample: boolean;
}

export interface Disparity {
  column: string;
  reference: string;
  groups: GroupRate[];
  chiSquare: number;
  df: number;
  pValue: number;
  /** Categories folded into "Other" because they were too many. */
  folded: number;
  /** Column held constant for adjustedRatio, if any. */
  control?: string | null;
}

export interface MeasureByGroup {
  column: string;
  measure: string;
  groups: { group: string; n: number; median: number; mean: number }[];
}

export interface TrendPoint {
  period: string;
  n: number;
  rate: number;
}

export interface Trend {
  interval: "month" | "quarter" | "year";
  overall: TrendPoint[];
  byGroup: { column: string; series: { group: string; points: TrendPoint[] }[] }[];
}

export interface Compliance {
  label: string;
  thresholdHours: number;
  n: number;
  exceeded: number;
  rate: number;
  medianHours: number;
  invalid: number;
  byGroup: { column: string; groups: { group: string; n: number; exceeded: number; rate: number; medianHours: number }[] }[];
  byPeriod: { period: string; n: number; rate: number }[];
}

export interface VersionChange {
  from: number;
  to: number;
  rowsBefore: number;
  rowsAfter: number;
  overallBefore: number | null;
  overallAfter: number | null;
  shifts: { column: string; group: string; before: number; after: number; changePp: number; nAfter: number }[];
}

export interface Analysis {
  version: number;
  rows: number;
  outcomeLabel: string | null;
  overall: { n: number; k: number; rate: number; excludedMissing: number } | null;
  disparities: Disparity[];
  measures: MeasureByGroup[];
  trend: Trend | null;
  compliance: Compliance | null;
  change: VersionChange | null;
  warnings: string[];
}

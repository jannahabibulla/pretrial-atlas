export type Framework =
  | "no-cash-bail"
  | "presumptive-release-risk-based"
  | "money-bail-with-reforms"
  | "traditional-money-bail";

export interface Citation {
  citation: string;
  title?: string;
  summary: string;
  url?: string;
}

export interface StatsSource {
  name: string;
  publisher: string;
  url: string;
  cadence: string;
  format: string;
  coversPretrial: boolean;
  notes?: string;
}

export interface StateLaw {
  code: string;
  name: string;
  framework: Framework;
  frameworkSummary: string;
  constitution?: { citation: string; summary: string; url?: string } | null;
  statutes: Citation[];
  courtRules: Citation[];
  preventiveDetention?: string | null;
  timelines?: string | null;
  riskAssessment?: string | null;
  recentReforms: { year: number; description: string }[];
  statsSources: StatsSource[];
  verified: boolean;
  notes?: string;
}

export interface Metric {
  key: string;
  label: string;
  unit: string;
  year: number;
  value: number;
  asOf?: string;
  source: {
    title: string;
    url: string;
    page?: string;
    /** APA reference fields */
    author?: string;
    published?: string | null;
    publisher?: string | null;
    reportNumber?: string | null;
  };
  notes?: string;
}

export interface StateStats {
  metrics: Metric[];
  sourceIndexUrl?: string;
  notes?: string;
}

/** Result of the court-website monitor for one source URL. */
export interface SourceCheck {
  stateCode: string;
  url: string;
  name: string;
  lastChecked: string;
  lastChanged: string | null;
  status: "ok" | "changed" | "new" | "error";
  error?: string;
  contentHash?: string;
  documentLinks: string[];
  newDocuments: string[];
  /** Link text for each document link, where the page gave one. */
  documentTitles?: Record<string, string>;
  /** What changed on the most recent meaningful change, compared with the saved page text. */
  lastChange?: SourceChange;
}

export interface SourceChange {
  at: string;
  newDocuments: { url: string; title: string }[];
  /** New or edited lines of page text (copied from the page). */
  added: string[];
  summary: string;
}

/** Figures Claude pulled out of a newly published report. Unreviewed until approved. */
export interface ExtractedReport {
  id: string;
  stateCode: string;
  documentUrl: string;
  detectedAt: string;
  status: "pending-review" | "approved" | "rejected" | "no-data" | "failed";
  reportTitle?: string;
  metrics: Metric[];
  summary?: string;
}

export const FRAMEWORK_LABELS: Record<Framework, string> = {
  "no-cash-bail": "Cash bail abolished",
  "presumptive-release-risk-based": "Presumptive release, risk-based",
  "money-bail-with-reforms": "Money bail with reforms",
  "traditional-money-bail": "Traditional money bail",
};

// Ordinal single-hue ramp (validated): lighter = less reliance on money bail.
export const FRAMEWORK_COLORS: Record<Framework, string> = {
  "no-cash-bail": "#84b9f3",
  "presumptive-release-risk-based": "#338ced",
  "money-bail-with-reforms": "#1b64be",
  "traditional-money-bail": "#0e3d7e",
};

export const FRAMEWORK_ORDER: Framework[] = [
  "no-cash-bail",
  "presumptive-release-risk-based",
  "money-bail-with-reforms",
  "traditional-money-bail",
];

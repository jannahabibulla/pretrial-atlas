/** The chart format shared by assistant answers, reports, the web renderer and the PDF renderer. */
export interface ChartMarker {
  /** Position on a year axis; fractions place a mid-year date (2023.71 = mid-September 2023). */
  x: number;
  label: string;
}

export interface ChartSpec {
  type: "line" | "bar";
  title: string;
  unit: string;
  series: { name: string; points: { x: number | string; y: number }[] }[];
  source?: string;
  /** Vertical lines for reforms taking effect. */
  markers?: ChartMarker[];
}

export const chartBlock = (spec: ChartSpec) => "```chart\n" + JSON.stringify(spec) + "\n```";

import { buildRegistry } from "@/lib/citations";
import { getMergedStats, getReforms, getStates } from "@/lib/data";

export const dynamic = "force-static";

// Every source the site cites, keyed by URL, for APA references in PDF exports.
export async function GET() {
  const [states, stats, reforms] = await Promise.all([getStates(), getMergedStats(), getReforms()]);
  return Response.json(buildRegistry(states, stats, reforms));
}

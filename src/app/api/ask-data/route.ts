import { getMergedStats, getReforms, getStates } from "@/lib/data";

// The figures the data engine needs, as one file, so the GitHub Pages site can answer in the browser.
export const dynamic = "force-static";

export async function GET() {
  const [states, stats, reforms] = await Promise.all([getStates(), getMergedStats(), getReforms()]);
  return Response.json({ states, stats, reforms });
}

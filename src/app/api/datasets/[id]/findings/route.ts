import { demoBlock } from "@/lib/demo";
import { aiOffResponse, aiAvailable, describeError, streamToResponse } from "@/lib/claude";
import { FINDINGS_PROMPT, datasetContext, streamAnalyst } from "@/lib/datasets/ai";
import { getMeta, loadWorkspace, saveMeta } from "@/lib/datasets/store";

export const maxDuration = 300;

// Streams AI findings for the latest version and saves them to the dataset.
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = demoBlock();
  if (blocked) return blocked;
  if (!aiAvailable()) return aiOffResponse();
  const id = (await params).id;
  const ws = await loadWorkspace(id);
  if (!ws) return Response.json({ error: "not found" }, { status: 404 });
  try {
    const stream = streamAnalyst(await datasetContext(ws.meta, ws.profile, ws.analysis), [
      { role: "user", content: FINDINGS_PROMPT },
    ]);
    return streamToResponse(stream, async (text) => {
      const meta = await getMeta(id);
      if (!meta) return;
      meta.findings = { text, generatedAt: new Date().toISOString(), version: ws.analysis.version };
      await saveMeta(meta);
    });
  } catch (e) {
    return Response.json({ error: describeError(e) }, { status: 500 });
  }
}

import { demoBlock } from "@/lib/demo";
import { aiOffResponse, aiAvailable, describeError, streamToResponse } from "@/lib/claude";
import { datasetContext, streamAnalyst } from "@/lib/datasets/ai";
import { loadWorkspace } from "@/lib/datasets/store";

export const maxDuration = 300;

// Q&A about one dataset, answered from its aggregate results.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = demoBlock();
  if (blocked) return blocked;
  if (!aiAvailable()) return aiOffResponse();
  const ws = await loadWorkspace((await params).id);
  if (!ws) return Response.json({ error: "not found" }, { status: 404 });
  const { messages } = (await req.json()) as { messages: { role: "user" | "assistant"; content: string }[] };
  if (!Array.isArray(messages) || !messages.length) return Response.json({ error: "messages required" }, { status: 400 });
  try {
    const stream = streamAnalyst(await datasetContext(ws.meta, ws.profile, ws.analysis), messages.slice(-20));
    return streamToResponse(stream);
  } catch (e) {
    return Response.json({ error: describeError(e) }, { status: 500 });
  }
}

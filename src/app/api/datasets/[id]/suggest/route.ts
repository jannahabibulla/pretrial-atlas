import { demoBlock } from "@/lib/demo";
import { aiOffResponse, aiAvailable, describeError } from "@/lib/claude";
import { suggestRoles } from "@/lib/datasets/ai";
import { loadWorkspace, saveMeta } from "@/lib/datasets/store";

// Claude maps columns to analysis roles from column summaries (no records are sent).
export async function POST(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const blocked = demoBlock();
  if (blocked) return blocked;
  if (!aiAvailable()) return aiOffResponse();
  const ws = await loadWorkspace((await params).id);
  if (!ws) return Response.json({ error: "not found" }, { status: 404 });
  try {
    const { roles, note } = await suggestRoles(ws.meta, ws.profile);
    ws.meta.roles = roles;
    ws.meta.rolesNote = `Suggested by AI: ${note}`;
    await saveMeta(ws.meta);
    return Response.json(ws.meta);
  } catch (e) {
    return Response.json({ error: describeError(e) }, { status: 500 });
  }
}

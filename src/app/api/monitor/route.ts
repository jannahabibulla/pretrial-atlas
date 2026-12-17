import { demoBlock } from "@/lib/demo";
import { runMonitor } from "@/lib/monitor";

export const maxDuration = 300;

// POST /api/monitor  { states?: ["NJ"], extract?: boolean }
// Set MONITOR_TOKEN in production and send it as `Authorization: Bearer <token>`.
export async function POST(req: Request) {
  const blocked = demoBlock();
  if (blocked) return blocked;
  const token = process.env.MONITOR_TOKEN;
  if (token && req.headers.get("authorization") !== `Bearer ${token}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as { states?: string[]; extract?: boolean };
  const result = await runMonitor({ states: body.states, extract: body.extract ?? true });
  return Response.json(result);
}

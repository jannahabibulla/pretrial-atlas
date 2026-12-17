import { getMergedStats, getReforms, getStates } from "@/lib/data";
import { runAsk } from "@/lib/ask/run";

// The built-in data engine: answers data questions from the site's figures without AI.
export async function POST(req: Request) {
  const { messages } = (await req.json()) as { messages: { role: "user" | "assistant"; content: string }[] };
  const asks = (messages ?? []).filter((m) => m.role === "user").map((m) => String(m.content).slice(0, 2000));
  if (!asks.length) return Response.json({ error: "messages required" }, { status: 400 });
  const [states, stats, reforms] = await Promise.all([getStates(), getMergedStats(), getReforms()]);
  const text = runAsk(asks, { states, stats, reforms });
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

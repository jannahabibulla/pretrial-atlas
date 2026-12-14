import { getMergedStats, getReforms, getStates } from "@/lib/data";
import { answerQuestion, dataYears } from "@/lib/ask/answer";
import { parseQuestion } from "@/lib/ask/parse";

// The built-in data engine: answers data questions from the site's figures without AI.
export async function POST(req: Request) {
  const { messages } = (await req.json()) as { messages: { role: "user" | "assistant"; content: string }[] };
  const asks = (messages ?? []).filter((m) => m.role === "user").map((m) => String(m.content).slice(0, 2000));
  if (!asks.length) return Response.json({ error: "messages required" }, { status: 400 });

  const [states, stats, reforms] = await Promise.all([getStates(), getMergedStats(), getReforms()]);
  const latest = dataYears(stats).max;
  const parsed = parseQuestion(asks[asks.length - 1], latest);

  // Follow-ups ("what about since 2019?") keep the places and years from the previous question.
  let context: string | undefined;
  if (!parsed.places.length && !parsed.frameworkQuery && !parsed.wantsCoverage) {
    for (let i = asks.length - 2; i >= 0; i--) {
      const prev = parseQuestion(asks[i], latest);
      if (prev.places.length) {
        parsed.places = prev.places;
        if (parsed.from === undefined && parsed.to === undefined) {
          parsed.from = prev.from;
          parsed.to = prev.to;
        }
        if (!parsed.topics.length && !parsed.wantsLaw) parsed.topics = prev.topics;
        context = `Continuing with ${parsed.places.map((p) => p.label).join(", ")} from your earlier question.`;
        break;
      }
    }
  }

  const text = answerQuestion(parsed, { states, stats, reforms }, context);
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

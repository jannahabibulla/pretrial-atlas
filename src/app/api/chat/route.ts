import type Anthropic from "@anthropic-ai/sdk";
import { getKnowledgeBase } from "@/lib/data";
import { FALLBACK_BETA, LEGAL_DISCLAIMER, MODEL, aiOffResponse, aiAvailable, describeError, getClient, streamToResponse } from "@/lib/claude";

export const maxDuration = 300;

const INSTRUCTIONS = `You are the data assistant for Pretrial Atlas, a site about U.S. state pretrial release law and official court statistics.

You answer from the site's knowledge base below: each state's framework, constitutional provision, statutes, court rules, reforms, official data sources, and verified statistics with their source reports.

How to answer:
- Ground every factual claim in the knowledge base. Cite the statute/rule citation or the source report title with its URL as a markdown link.
- If the knowledge base lacks what is asked (a state, a year, a metric), say so plainly and say what is available instead. Never fill gaps with outside numbers or estimates.
- When comparing states, warn when metrics are defined differently or measured at different points in time.
- Use markdown: short headings, tables for comparisons, bullet lists. Keep it tight.
- ${LEGAL_DISCLAIMER}

Charts: when a comparison over years would be clearer as a chart, add one fenced block with the language tag \`chart\` containing JSON only, in this shape:
{"type":"line"|"bar","title":"...","unit":"people|%|...","series":[{"name":"New Jersey","points":[{"x":2017,"y":123}]}],"source":"short source note"}
Use only numbers from the knowledge base. At most 4 series per chart, one unit per chart (never mix units). Put the chart after the text it supports, and also give the numbers in a table.`;

export async function POST(req: Request) {
  if (!aiAvailable()) return aiOffResponse();
  const { messages } = (await req.json()) as { messages: { role: "user" | "assistant"; content: string }[] };
  if (!Array.isArray(messages) || !messages.length) {
    return Response.json({ error: "messages required" }, { status: 400 });
  }
  const kb = await getKnowledgeBase();
  try {
    const stream = getClient().beta.messages.stream({
      model: MODEL,
      max_tokens: 16000,
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      output_config: { effort: "medium" },
      system: [
        { type: "text", text: INSTRUCTIONS },
        // The knowledge base is stable between requests, so it is cached.
        { type: "text", text: `<knowledge_base>\n${kb}\n</knowledge_base>`, cache_control: { type: "ephemeral" } },
      ],
      messages: messages.slice(-20).map(
        (m): Anthropic.Beta.BetaMessageParam => ({ role: m.role, content: m.content }),
      ),
    });
    return streamToResponse(stream);
  } catch (err) {
    return Response.json({ error: describeError(err) }, { status: 500 });
  }
}

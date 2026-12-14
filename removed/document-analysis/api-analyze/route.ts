import type Anthropic from "@anthropic-ai/sdk";
import mammoth from "mammoth";
import { getMergedStats, getState } from "@/lib/data";
import { ALL_STATES } from "@/lib/state-meta";
import { FALLBACK_BETA, LEGAL_DISCLAIMER, MODEL, aiOffResponse, aiAvailable, describeError, getClient, streamToResponse } from "@/lib/claude";

export const maxDuration = 300;
const MAX_BYTES = 30 * 1024 * 1024;

const INSTRUCTIONS = `You analyze legal documents (complaints, bail/detention motions, orders, hearing transcripts, case summaries) against a specific state's pretrial release framework for Pretrial Atlas.

Structure the answer in markdown:
1. **What the document is** — type, court, stage, parties (initials only unless names are needed), key dates.
2. **Pretrial posture** — charges, release/detention decision or request, conditions, bail amount, risk-assessment results, anything the document says about release.
3. **How it fits the state framework** — tie each point to the specific constitutional provision, statute or court rule in the state data (cite them). Note deadlines (e.g. detention-hearing timelines) and whether the document shows them met, missed, or unclear.
4. **Context from statewide data** — where this case sits relative to the state's verified statistics, if relevant figures exist. Do not invent figures.
5. **Questions or issues to look into** — possible issues, missing information, and points a practitioner would check.

Rules: quote the document briefly when you rely on it; say clearly when the document doesn't contain something; distinguish what the state data says from general knowledge, and flag general knowledge as needing verification against current law. ${LEGAL_DISCLAIMER}`;

export async function POST(req: Request) {
  if (!aiAvailable()) return aiOffResponse();
  const form = await req.formData();
  const file = form.get("file");
  const stateCode = String(form.get("state") ?? "").toUpperCase();
  const question = String(form.get("question") ?? "").trim();

  const meta = ALL_STATES.find((s) => s.code === stateCode);
  if (!meta) return Response.json({ error: "Choose a state." }, { status: 400 });
  if (!(file instanceof File) || file.size === 0) return Response.json({ error: "Attach a document." }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ error: "File is larger than 30 MB." }, { status: 400 });

  const buf = Buffer.from(await file.arrayBuffer());
  const name = file.name.toLowerCase();
  let docBlock: Anthropic.Beta.BetaContentBlockParam;
  if (file.type === "application/pdf" || name.endsWith(".pdf")) {
    docBlock = {
      type: "document",
      title: file.name,
      source: { type: "base64", media_type: "application/pdf", data: buf.toString("base64") },
    };
  } else if (name.endsWith(".docx")) {
    const { value } = await mammoth.extractRawText({ buffer: buf });
    docBlock = { type: "document", title: file.name, source: { type: "text", media_type: "text/plain", data: value } };
  } else if (file.type.startsWith("text/") || /\.(txt|md|rtf)$/.test(name)) {
    docBlock = {
      type: "document",
      title: file.name,
      source: { type: "text", media_type: "text/plain", data: buf.toString("utf8") },
    };
  } else {
    return Response.json({ error: "Upload a PDF, Word (.docx) or text file." }, { status: 400 });
  }

  const [law, stats] = await Promise.all([getState(stateCode), getMergedStats()]);
  const stateData = JSON.stringify({ state: meta, law, statistics: stats[stateCode] ?? null });

  try {
    const stream = getClient().beta.messages.stream({
      model: MODEL,
      max_tokens: 32000,
      betas: [FALLBACK_BETA],
      fallbacks: "default",
      output_config: { effort: "high" },
      system: INSTRUCTIONS,
      messages: [
        {
          role: "user",
          content: [
            docBlock,
            { type: "text", text: `<state_data>\n${stateData}\n</state_data>` },
            {
              type: "text",
              text: question
                ? `Analyze this document under ${meta.name} pretrial law. The user's question: ${question}`
                : `Analyze this document under ${meta.name} pretrial law.`,
            },
          ],
        },
      ],
    });
    return streamToResponse(stream);
  } catch (err) {
    return Response.json({ error: describeError(err) }, { status: 500 });
  }
}

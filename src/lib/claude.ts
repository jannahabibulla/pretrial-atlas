import Anthropic from "@anthropic-ai/sdk";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

export const MODEL = process.env.CLAUDE_MODEL ?? "claude-opus-5-5";

// Server-side fallback: if a request is declined by a safety classifier,
// the API re-runs it on a suitable fallback model inside the same call.
export const FALLBACK_BETA = "server-side-fallback-2026-07-01";

/** Shown wherever an AI feature is used while no Claude key is set up. */
export const AI_OFF_MESSAGE =
  "AI features are turned off because no Claude API key is set up. Everything else on the site still works.";

/** True when the server has some Claude credential: an env var or an `ant auth login` profile. */
export function aiAvailable(): boolean {
  if (process.env.ANTHROPIC_API_KEY?.trim() || process.env.ANTHROPIC_AUTH_TOKEN?.trim()) return true;
  const dir = join(process.env.XDG_CONFIG_HOME || join(homedir(), ".config"), "anthropic");
  try {
    return existsSync(dir) && readdirSync(dir).length > 0;
  } catch {
    return false;
  }
}

/** A 503 response the browser turns into the "turned off" notice. */
export function aiOffResponse() {
  return Response.json({ error: AI_OFF_MESSAGE, aiOff: true }, { status: 503 });
}

let client: Anthropic | null = null;
export function getClient() {
  // The SDK resolves ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN or an `ant auth login` profile.
  client ??= new Anthropic();
  return client;
}

export const LEGAL_DISCLAIMER =
  "You provide legal information and data analysis, not legal advice. Say so briefly when a user asks what they should do in a specific case.";

/** Turns a streaming Claude response into a plain-text HTTP stream for the browser. */
export function streamToResponse(
  stream: ReturnType<Anthropic["beta"]["messages"]["stream"]>,
  onDone?: (text: string) => Promise<void> | void,
) {
  const encoder = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        const final = await stream.finalMessage();
        if (onDone && final.stop_reason === "end_turn") {
          const text = final.content.map((b: Anthropic.Beta.BetaContentBlock) => (b.type === "text" ? b.text : "")).join("");
          await onDone(text);
        }
        if (final.stop_reason === "refusal") {
          controller.enqueue(encoder.encode("\n\n_The model declined to answer this request._"));
        } else if (final.stop_reason === "max_tokens") {
          controller.enqueue(encoder.encode("\n\n_(Response truncated at the length limit.)_"));
        }
      } catch (err) {
        controller.enqueue(encoder.encode(`\n\n**Error:** ${describeError(err)}`));
      } finally {
        controller.close();
      }
    },
    cancel() {
      stream.abort();
    },
  });
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}

export function describeError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) {
    return "No valid Claude credentials on the server. Set ANTHROPIC_API_KEY in .env.local (or run `ant auth login`) and restart.";
  }
  if (err instanceof Anthropic.RateLimitError) return "Rate limited by the Claude API — try again shortly.";
  if (err instanceof Anthropic.BadRequestError) return `Bad request: ${err.message}`;
  if (err instanceof Anthropic.APIError) return `Claude API error ${err.status}: ${err.message}`;
  if (err instanceof Error && /credentials|api key|apiKey|authToken/i.test(err.message)) {
    return "No Claude credentials found on the server. Set ANTHROPIC_API_KEY in .env.local (or run `ant auth login`) and restart.";
  }
  return err instanceof Error ? err.message : String(err);
}

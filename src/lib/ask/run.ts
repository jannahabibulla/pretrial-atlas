import { answerQuestion, dataYears, type AskData } from "./answer";
import { parseQuestion } from "./parse";

export type { AskData };

/**
 * The built-in data engine: answers the last question from the site's figures, without AI.
 * Runs on the server (/api/ask) or, on the GitHub Pages site, in the browser.
 */
export function runAsk(asks: string[], data: AskData): string {
  const latest = dataYears(data.stats).max;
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
  return answerQuestion(parsed, data, context);
}

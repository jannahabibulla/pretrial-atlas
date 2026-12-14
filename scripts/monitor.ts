/**
 * One monitoring pass from the command line:
 *   npm run monitor            # check every source, extract figures from new PDFs
 *   npm run monitor -- NJ NY   # only these states
 *   npm run monitor -- --no-extract
 */
import { runMonitor } from "../src/lib/monitor";

const args = process.argv.slice(2);
const states = args.filter((a) => /^[A-Za-z]{2}$/.test(a)).map((a) => a.toUpperCase());
async function main() {
const result = await runMonitor({
  states: states.length ? states : undefined,
  extract: !args.includes("--no-extract"),
  log: console.log,
});
console.log(
  `\nChecked ${result.checked} sources · ${result.changed.length} changed · ` +
    `${result.newDocuments.length} new documents · ${result.extracted} extracted · ${result.errors.length} errors`,
);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

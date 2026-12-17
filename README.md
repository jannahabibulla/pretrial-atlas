# Pretrial Atlas: a legal research tool for pretrial justice

A legal research tool for the **pretrial phase**. It has:
- a clickable map of all 50 states, with a page per state on its pretrial release law and charts of official court statistics;
- a monitor that re-checks each state's court statistics pages for new reports;
- **investigations**, where you upload institutional records to find implementation patterns, track changes between extracts and test for disparities;
- a data assistant, a PSA simulator, and PDF export with APA citations for every report.

## Pages

| Route | What it does |
|---|---|
| `/` | U.S. map shaded by pretrial framework. Click a state to preview it, double-click or press Enter to open it. |
| `/states/[code]` | Constitutional provision, statutes, court rules, preventive detention, hearing timelines, reform timeline, charts of verified figures (each linked to its source report), newly detected figures awaiting review, and monitor status for each source. |
| `/assistant` | Ask a data question ("compare changes in NJ, NYC and Illinois over the last 10 years", "did New York's bail reform change the jail population?") and get findings, charts, tables, reform before/after tests and sources, downloadable as an APA PDF. Without a Claude key it uses the built-in data engine (below); with one, Claude answers from the same data. |
| `/psa` | PSA simulator: enter a made-up person's age, charge and record and see the Public Safety Assessment's failure-to-appear score, new-criminal-arrest score and violence flag, with a points breakdown, "what would change the score" list, a two-profile comparison, and a PDF with APA references. Lists the states whose law pages mention the PSA. |
| `/compare` | Case comparison: enter one case (or add its documents) and see where Kentucky, New Jersey, New York, Illinois, Texas and California's release rules point: must release, money bail possible, detention possible or presumed, with each step cited and a PSA estimate where relevant. Downloadable as an APA PDF. |
| `/monitor` | Status of every monitored court source, a "check now" button, and the review queue for extracted figures. |
| `/updates` | Updates feed (new laws and court orders, newly published official data, changes found on monitored court sites, new reports) and the source summarizer. The 3 newest items also show in the "Most recent updates" box on the home page. |
| `/case-study` | Product case study: the problem, users, key product decisions and tradeoffs, success metrics, limits and roadmap. |
| `/investigations` | Upload CSV/Excel institutional records (bookings, release decisions, hearing logs); each dataset gets a workspace. |
| `/investigations/[id]` | Disparities by group (rates, Wilson 95% CIs, rate ratios, Mantel-Haenszel ratios adjusted for e.g. charge level, chi-square tests), statutory-deadline compliance, trends, changes since the previous upload, AI-drafted findings, and Q&A. |

Every chart, chat answer, PSA simulation and investigation has a **Download PDF** button. The PDF is APA-styled: Times 12 pt, numbered figures and tables with italic titles, parenthetical in-text citations, and a References list with hanging indents. Agency reports, undated web pages (with a retrieval date), statutes and uploaded data sets each use the matching APA 7 form.

## Data assistant: the built-in data engine

`src/lib/ask/` answers questions with no AI, so every number traces to a source:

- **`parse.ts`** reads the question: places (state names, two-letter codes, misspellings such as "Illonis", and cities: NYC, outside NYC, Cook County/Chicago, Denver, Baltimore), years ("last 10 years", "since 2019", "2015-2020") and topics (jail population, release, money bail, detention, court appearance, rearrest, case volume). Follow-ups ("what about since 2019?") reuse the previous question's places.
- **`answer.ts`** picks the best matching series per place, charts places together only when the measures are of the same kind (an FTA rate never shares a chart with an appearance rate), adds a percent-change chart for counts, tables, definitions, a before/after reform test, the reform timeline and linked sources. If a state has no statewide series it uses a county/city series and says so; if a topic is missing it says what *is* available.

## Reform timelines and before/after tests

- `research/reforms.json` and the `reforms` arrays in `research/stats/XX.json` hold effective dates with official sources; `npm run build:data` writes `data/reforms.json`. Year-only entries from each state's law page fill in the rest.
- Charts draw a dashed, numbered line where each dated reform took effect (web and PDF).
- `src/lib/reforms.ts` → `beforeAfter()` compares the years before and after a **major** reform. A reform that takes effect after March makes its own year a transition year, left out of both sides. With at least 3 years on each side it runs an interrupted time-series test (segmented regression: level shift and trend change, t-test p-values); otherwise the result is labelled descriptive. Results always note that before/after differences show what changed, not why, and flag 2020–2021 (COVID-19).

## Case comparison

`src/lib/case/` runs one case through several states' pretrial release rules. Each state is a hand-written function in `src/lib/case/rules/` built from sourced research in `research/rules/<STATE>.json` (statutes, court rules, court opinions and published frameworks, with links). New Jersey uses its published Decision Making Framework matrix; Kentucky's PSA score-to-risk-level cut-points aren't published, so the tool shows both branches.

- **Documents stay on the device.** Files are read in the browser (pdfjs-dist for PDFs, mammoth for Word). Nothing is uploaded or saved. `detect.ts` suggests facts with the sentence each was found in; the user confirms each one.
- **What it is and isn't.** It shows where each state's rules point for a case like this. It does not predict a judge's decision and isn't a release recommendation. Charges are matched to rules by type, but many rules depend on the exact statute, so results say "possibly" where that matters. Each state lists what the research couldn't confirm.
- **Adding a state:** research it with `research/rules/BRIEF.md`, write `rules/<code>.ts`, and add it to `rules/index.ts`.

## Updates and the source summarizer

- **Updates feed** (`src/lib/updates.ts`): built from data already in the app, nothing invented. Dated reforms, each official report source (dated by its publication date), monitor changes and new reports the monitor found. Future dates (laws not yet in effect) go under "Coming up". Only pretrial items are shown: new reports and page changes from court sites must mention pretrial topics such as bail, release, detention, jail, risk assessment or court appearance (`src/lib/relevance.ts`). The monitor uses the same check, so off-topic reports (sentencing, juvenile, sex offenses) are not flagged as new.
- **Change summaries:** the monitor now saves the text of each source page (`data/snapshots/`) and, on the next check, compares it. A source only counts as "changed" when new reports are linked or new lines of text appear. The first run after this update creates the saved copies, so change summaries start from the second "Check all sources now".
- **Source summarizer** (`src/lib/summarize.ts`): paste text, upload a PDF/Word/text file, or give a link. It picks key sentences, figures, topics and states straight from the source text (no AI, no API key). Files are read in your browser. Links are fetched once by `/api/fetch-source`, which blocks private and local addresses, and nothing is stored. Some sites block automatic downloads; in that case, download the file and upload it.
- The summary can be downloaded as an APA-style PDF.

## PSA simulator

`src/lib/psa.ts` holds the scoring rules: the factor weights and the points-to-scaled-score tables published by Advancing Pretrial Policy & Research on its "How the PSA Works" page (factor weights tab). Nothing is estimated or invented. FTA points run 0–7, NCA 0–13 and NVCA 0–7, and the violence flag is "yes" at a scaled NVCA score of 4 or more. These maximums match the public Movement Alliance Project / MediaJustice simulator on pretrialrisk.com.

It is an educational simulation, not an official PSA tool. Real scoring uses official records and each jurisdiction's own definitions, for example which offenses count as violent. The scores don't set release conditions: each jurisdiction's Release Conditions Matrix does, so the simulator stops at the scores. `src/lib/psa-report.ts` builds the PDF.

## Investigations: how the analysis works

- **Numbers come from code, not the model.** `src/lib/datasets/analyze.ts` computes every rate, interval, ratio and test. Claude only interprets those aggregates and is told not to compute or invent figures.
- **Records stay on the server.** Uploaded files live in `data/datasets/` (git-ignored). Claude receives column summaries and aggregate results only, never rows.
- **Analysis setup.** You choose the outcome (e.g. detained = Yes), up to four group columns, an optional factor to hold constant, a date for trends, an amount to compare and a deadline check (start → end ≤ N hours). "Suggest with AI" proposes these from column names and values.
- **Tracking change.** Uploading a newer extract creates a version. The workspace compares it with the previous one and flags any group whose rate moved ≥ 5 points (n ≥ 30).
- **Try it** with `samples/SYNTHETIC-*.csv`. These are invented records with a built-in disparity and a late-hearing county, generated by `scripts/make-sample.mjs`. They are not real data.

## Setup

```bash
npm install
cp .env.example .env.local     # add ANTHROPIC_API_KEY (or run `ant auth login`)
npm run build:data             # merge research/ into data/
npm run dev
```

The assistant and figure extraction use Claude (`claude-opus-5-5` by default, override with `CLAUDE_MODEL`). Requests opt into server-side refusal fallbacks (`fallbacks: "default"`), so a request one model declines is retried on a fallback model.

## How the data stays current

```
research/*.json ──build:data──▶ data/states.json   (law + official source URLs)
                                data/stats.json    (verified figures, each with source URL + page)

monitor (timer / button / CLI)
  fetch each source URL ─▶ fingerprint linked reports + page text ─▶ data/monitor.json
  new PDF report found  ─▶ Claude extracts figures with page + quote ─▶ data/extracted.json (pending-review)
  reviewer approves     ─▶ figures join the charts and the assistant's data
```

- **Timer:** with `MONITOR_INTERVAL_HOURS=24` the server re-checks every source daily (`src/instrumentation.ts`).
- **CLI:** `npm run monitor`, `npm run monitor -- NJ NY` or `npm run monitor -- --no-extract`. Use this from cron or a scheduled job when deploying to serverless hosting, where in-process timers don't run.
- **Review:** figures extracted automatically are never shown as verified. They appear in amber, labeled "unreviewed", until approved on `/monitor`.

## Data files

- `data/states.json`: one object per state (see `src/lib/types.ts` → `StateLaw`).
- `data/stats.json`: `{ "NJ": { metrics: [{ key, label, unit, year, value, asOf, source: { title, url, page } }] } }`.
- `data/reforms.json`: dated reform events (`src/lib/reforms.ts` → `ReformEvent`).
- `data/monitor.json`, `data/extracted.json`: written by the monitor.

To add or correct a state, edit `research/states-*.json`, `research/stats.json` or a per-state file `research/stats/XX.json` (`{ code, sourceIndexUrl, notes, metrics, reforms }`), then run `npm run build:data`. Sub-state series use a key prefix: `nyc_`, `nonnyc_`, `cook_`, `denver_`, `baltimore_`.

## Known limitations

- Several court sites (e.g. MD, MN, MS, NC, NV) return 403 to automated requests. The monitor marks them "check manually" and does not try to get around the block.
- Some sites (e.g. NJ Courts) serve report PDFs to browsers but return a bot-check page to scripts. New reports from them are queued under "New reports needing manual entry" instead of being auto-extracted.
- Statistics are loaded for NJ, NY (statewide, NYC and outside NYC), CA, MD (statewide and Baltimore City), IL (OSPS counties and Cook County), CO, KY and NM. Coverage is uneven: IL has no statewide jail series, CA's annual jail data stops at 2021, CO has only 2019–2020 jail figures (later data sits behind a site that blocks automated access), and MD's statewide release shares cover fiscal 2016–2021. Each state's `notes` lists definitions and gaps.
- 7 states (AR, GA, IA, MD, MS, NH, OK) have legal summaries that couldn't be fully checked against official text. Their pages say so, and each entry's `notes` lists the gaps.

## Online demo (GitHub Pages)

Live at **https://jannahabibulla.github.io/pretrial-atlas/**. Every push to GitHub rebuilds it (`.github/workflows/pages.yml`).

GitHub Pages serves plain files with no server, so that build (`PAGES=1`) leaves out the parts that need one: uploading records (Investigations), checking sources and approving figures, AI chat, and summarizing from a web link. The map, state pages, data assistant (its built-in engine runs in the browser), Case comparison, PSA simulator, Updates, the summarizer (upload or paste) and every PDF download work.

## Before deploying publicly

- Add user accounts and access control. There is no login yet, so anyone who can reach the server can upload and view datasets.
- Set `MONITOR_TOKEN` so only you can trigger runs and approve figures.
- Swap the JSON files for a database if more than one server instance will write to them.
- Have a lawyer review the legal summaries. Statutes change, and each summary records whether it was verified against official text.

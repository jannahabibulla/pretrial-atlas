# Research brief: how a state's pretrial release rules would treat one case

Goal: Pretrial Atlas will let a user enter one criminal case (charges, record, PSA-style factors) and show, for several states, what that state's **rules and procedures** say would happen at the pretrial release stage: must the person be released? can money bail be set? can they be detained without bail, and how? what risk tool is used and how do scores map to a recommendation?

We encode the rules in code by hand from your research, so we need **precise, sourced legal facts**, not summaries from memory.

## Rules for you
- Every fact needs a source: the official statute/rule/court page URL (state legislature, state court, official court order or published framework). Secondary sources (news, advocacy, law reviews) only to point you to the primary source, or when no primary source can be loaded, and mark those facts `"verified": false`.
- Quote the operative words briefly (at most 25 words per quote).
- Never guess. If you can't find or load something, say so in `gaps`.
- If a site blocks automated access (403, CAPTCHA, 429), skip it and use another official copy. Do not try to get around blocks.
- Current law as of late 2026. Note recent changes with effective dates.
- The existing summary for the state is in `data/states.json` (field `code`); start from it, but verify.

## Case features the code will know (map rules onto these where you can)
Charge facts (for the most serious charge): `level` = felony | misdemeanor | (state's own classes, e.g. "Class A felony", "indictable 1st degree"); tags: `capital_or_murder`, `life_sentence_possible`, `violent` (say how the state defines it), `sex_offense`, `domestic_violence`, `firearm`, `dui`, `drug_possession`, `drug_distribution`, `property`, `protective_order_violation`, `witness_intimidation`.
Context: `on_pretrial_release_at_arrest`, `on_probation_or_parole`, `prior_fta` (count, recency), `prior_violent_conviction`, `prior_felony_conviction`, `age`.
PSA results if the state uses the PSA: FTA scaled 1-6, NCA scaled 1-6, NVCA flag yes/no.

## Write a JSON file at `research/rules/<CODE>.json` with this shape
```json
{
  "code": "NJ",
  "name": "New Jersey",
  "asOf": "2026-12",
  "moneyBail": {
    "status": "allowed | restricted | abolished | allowed-last-resort",
    "rule": "plain-English rule",
    "abilityToPay": "is the court required to consider ability to pay? how?",
    "sources": [{"url": "", "cite": "", "quote": ""}]
  },
  "defaultAtFirstAppearance": {"rule": "presumption (e.g. release on least restrictive conditions)", "sources": []},
  "preArraignmentRelease": {"rule": "who can be released before seeing a judge (citation release, bail schedules, administrative release protocol) and who is excluded", "sources": []},
  "mustReleaseCategories": {"rule": "charges/situations where the court must release (no money bail, no detention), if any", "conditions": ["expressed with the case-feature tags above where possible"], "sources": []},
  "moneyBailEligible": {"rule": "charges/situations where money bail may be set", "conditions": [], "sources": []},
  "detention": {
    "available": true,
    "eligibleWhen": [{"condition": "tags/charge levels", "text": "statutory wording summary", "source": {"url": "", "cite": "", "quote": ""}}],
    "presumptions": [{"condition": "", "presumes": "detention | release", "rebuttable": true, "source": {}}],
    "whoMoves": "prosecutor motion / court on own motion",
    "standard": "e.g. clear and convincing evidence that no conditions can reasonably assure ...",
    "hearingDeadline": "",
    "sources": []
  },
  "riskAssessment": {
    "tool": "PSA / other / none",
    "statewide": true,
    "howUsed": "how scores reach the judge, whether mandatory to consider",
    "decisionFramework": "Is there a published score-to-recommendation matrix (e.g. NJ Decision Making Framework / KY risk levels)? Describe it exactly, cell by cell if published, with source. If not public, say so.",
    "scoreToLevel": "if the state maps PSA scores to low/moderate/high, give the exact mapping and source",
    "sources": []
  },
  "timelines": {"firstAppearance": "", "detentionHearing": "", "speedyTrialIfDetained": "", "sources": []},
  "specialRules": [{"topic": "e.g. domestic violence holds, probation detainers, 48-hour hold", "rule": "", "source": {}}],
  "localVariation": "what varies by county/city (bail schedules, matrices, pretrial services coverage)",
  "gaps": ["what you could not confirm"],
  "notes": ""
}
```
Keep each `rule` to 1-3 plain sentences. Put long statutory lists (e.g. every detention-eligible offense) in `eligibleWhen` as separate entries.

When done, reply with a 5-line summary: file path, the 3 most important rules, and the biggest gaps.

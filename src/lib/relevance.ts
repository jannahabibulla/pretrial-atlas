/**
 * Is this text about the pretrial phase? Used to keep the updates feed and the
 * monitor's "new report" list on topic (a court site may also post reports on
 * sentencing, sex offenses, juvenile cases and so on).
 */
const PRETRIAL =
  /\b(pre-?trial|bail|bond(?:s|ed)?|release[ds]?|releasing|detention|detain(?:ed|ee)?s?|jail|arraign\w*|recognizance|risk assessment|public safety assessment|psa|failure to appear|fta|court appearance|appearance rates?|magistrate|first appearance|booking|custody|speedy trial|criminal justice reform|cjr|bail reform)\b/i;
const NOT_PRETRIAL = /\b(press|news|media) release\b/gi;

export function isPretrial(...texts: (string | undefined | null)[]) {
  const text = texts
    .filter(Boolean)
    .map((t) => decodeURIComponent(String(t)).replace(/[-_/.]+/g, " "))
    .join(" ")
    .replace(NOT_PRETRIAL, "");
  return PRETRIAL.test(text);
}

// Generates SYNTHETIC pretrial booking records for trying the investigation workspace.
// These are invented records with built-in patterns, not real data.
import fs from "fs";
let seed = 42;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32);
const pick = (pairs) => { let r = rnd(), a = 0; for (const [v, w] of pairs) { a += w; if (r < a) return v; } return pairs.at(-1)[0]; };
const groups = { race: [["White", 0.48], ["Black", 0.3], ["Hispanic", 0.17], ["Asian", 0.03], ["Other", 0.02]] };
const counties = [["Atlantic", 0.3], ["Bergen", 0.4], ["Camden", 0.3]];

function make(n, startYear, endYear) {
  const rows = [["booking_id", "booking_date", "race", "sex", "age_group", "county", "charge_level", "release_decision", "detained", "bail_amount", "arrest_datetime", "first_hearing_datetime"]];
  for (let i = 0; i < n; i++) {
    const t = Date.UTC(startYear, 0, 1) + rnd() * (Date.UTC(endYear + 1, 0, 1) - Date.UTC(startYear, 0, 1));
    const race = pick(groups.race);
    const sex = pick([["Male", 0.78], ["Female", 0.22]]);
    const age = pick([["18-24", 0.25], ["25-34", 0.35], ["35-44", 0.22], ["45+", 0.18]]);
    const county = pick(counties);
    const charge = pick([["Misdemeanor", 0.45], ["Felony 3-4", 0.35], ["Felony 1-2", 0.2]]);
    // Built-in pattern: detention odds vary by charge, and (unexplained by charge) by race.
    let p = { Misdemeanor: 0.06, "Felony 3-4": 0.18, "Felony 1-2": 0.42 }[charge];
    if (race === "Black") p *= 1.45;
    if (race === "Hispanic") p *= 1.2;
    const detained = rnd() < p;
    const decision = detained ? "Detained" : pick([["Released ROR", 0.35], ["Released with conditions", 0.6], ["Monetary bail", 0.05]]);
    const bail = decision === "Monetary bail" ? Math.round((500 + rnd() * 20000) / 100) * 100 : "";
    // Built-in pattern: Camden's first hearings run late.
    const hours = county === "Camden" ? 20 + rnd() * 70 : 10 + rnd() * 45;
    const arrest = new Date(t);
    const hearing = new Date(t + hours * 36e5);
    rows.push([`B${String(i + 1).padStart(6, "0")}`, arrest.toISOString().slice(0, 10), race, sex, age, county, charge, decision, detained ? "Yes" : "No", bail, arrest.toISOString().slice(0, 16), hearing.toISOString().slice(0, 16)]);
  }
  return rows.map((r) => r.join(",")).join("\n") + "\n";
}
fs.writeFileSync("samples/SYNTHETIC-pretrial-bookings-2022-2024.csv", make(6000, 2022, 2024));
seed = 7;
fs.writeFileSync("samples/SYNTHETIC-pretrial-bookings-2022-2025.csv", make(8000, 2022, 2025));
console.log("wrote samples/");

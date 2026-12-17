import { Suspense } from "react";
import { PageHeader } from "@/components/PageHeader";
import Link from "next/link";
import { PsaSimulator } from "@/components/psa/PsaSimulator";
import { getStates } from "@/lib/data";
import { PSA_SOURCE, SCALES } from "@/lib/psa";

export default function PsaPage() {
  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <PageHeader icon="gauge" eyebrow="Risk assessment" title="PSA simulator">
        <p>
        The Public Safety Assessment (PSA) is an actuarial pretrial risk assessment. It uses nine factors about a person&apos;s
        age, current charge and record to produce three results: a failure-to-appear score, a new-criminal-arrest score, and
        a yes/no flag for new violent criminal activity. Change the answers to see how each factor moves the scores.
        </p>
        <p className="text-xs text-ink-3 mt-2">
        Built from the factor weights and scaled-score tables published by Advancing Pretrial Policy &amp; Research in{" "}
        <a href={PSA_SOURCE.url} target="_blank" rel="noreferrer" className="text-accent hover:underline">
          How the PSA Works
        </a>
        . This is an educational simulation, not an official PSA tool: real scoring uses official records and each
        jurisdiction&apos;s definitions (for example, which offenses count as violent).
        </p>
      </PageHeader>

      <div>
        <PsaSimulator />
      </div>

      <section className="mt-10 grid lg:grid-cols-2 gap-6">
        <div className="bg-surface border border-rule rounded-xl p-5">
          <h2 className="text-lg font-semibold">How points become scores</h2>
          <div className="mt-3 grid grid-cols-3 gap-4 text-sm">
            {(["fta", "nca", "nvca"] as const).map((o) => (
              <table key={o} className="w-full">
                <caption className="text-left text-xs font-medium text-ink-2 pb-1">{o.toUpperCase()}</caption>
                <thead>
                  <tr className="text-left text-xs text-ink-3 border-b border-rule">
                    <th className="py-1 font-normal">Points</th>
                    <th className="py-1 font-normal text-right">{o === "nvca" ? "Scaled (flag)" : "Scaled"}</th>
                  </tr>
                </thead>
                <tbody>
                  {SCALES[o].map(([lo, hi, s]) => (
                    <tr key={s} className="border-b border-rule last:border-0 tabular-nums">
                      <td className="py-1">{lo === hi ? lo : `${lo}–${hi}`}</td>
                      <td className="py-1 text-right">
                        {s}
                        {o === "nvca" && <span className="text-ink-3"> {s >= 4 ? "(yes)" : "(no)"}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </div>
        </div>
        <div className="bg-surface border border-rule rounded-xl p-5 text-sm text-ink-2 leading-relaxed space-y-2">
          <h2 className="text-lg font-semibold text-ink">What the scores do and don&apos;t do</h2>
          <p>
            Scores don&apos;t decide release. Before using the PSA, each jurisdiction must adopt a <strong>Release Conditions
            Matrix</strong>, a local policy matching scores to release conditions. Judges weigh the PSA with other information;
            it does not replace judicial discretion.
          </p>
          <p>
            Because every state sets its own matrix, the same scores can lead to different outcomes in New Jersey, Kentucky or
            Arizona. This simulator stops at the scores and recommends no release decision.
          </p>
          <p className="text-xs text-ink-3">
            Use of the PSA is subject to its terms of use and the PSA Core Requirements, as stated on the source page.
          </p>
        </div>
      </section>

      <Suspense fallback={null}>
        <PsaStates />
      </Suspense>
    </div>
  );
}

async function PsaStates() {
  const states = (await getStates()).filter((s) => /\bPSA\b|Public Safety Assessment/.test(s.riskAssessment ?? ""));
  if (!states.length) return null;
  return (
    <section className="mt-6 bg-surface border border-rule rounded-xl p-5">
      <h2 className="text-lg font-semibold">States where the site&apos;s legal research mentions the PSA</h2>
      <ul className="mt-3 grid md:grid-cols-2 gap-3 text-sm">
        {states.map((s) => (
          <li key={s.code} className="rounded-lg border border-rule p-3">
            <Link href={`/states/${s.code}`} className="font-medium text-accent hover:underline">
              {s.name}
            </Link>
            <p className="text-ink-2 mt-0.5">{s.riskAssessment}</p>
          </li>
        ))}
      </ul>
      <p className="text-xs text-ink-3 mt-3">
        From each state&apos;s law page. Some local or partial uses may be missing; check the state page for sources.
      </p>
    </section>
  );
}

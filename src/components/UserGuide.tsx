import Link from "next/link";

interface Tool {
  href: string;
  name: string;
  forWhat: string;
  steps: string[];
  tip?: string;
}

const TOOLS: Tool[] = [
  {
    href: "/",
    name: "State map",
    forWhat: "See how every state handles pretrial release at a glance.",
    steps: [
      "States are colored by their release system (see the legend).",
      "Click a state to preview it; double-click to open its full page.",
      "Zoom with the + and − buttons, or drag to move around.",
    ],
  },
  {
    href: "/states/NJ",
    name: "State pages",
    forWhat: "Read one state's law and official statistics in depth.",
    steps: [
      "Open a state from the map or the \"Jump to a state\" list.",
      "Read the statutes, court rules and timeline of reforms, each linked to its source.",
      "Charts show numbered lines where reforms took effect, with a before-and-after test.",
    ],
    tip: "Use \"Download state report\" for a PDF with APA citations.",
  },
  {
    href: "/assistant",
    name: "Data assistant",
    forWhat: "Ask a question about the data in plain words.",
    steps: [
      "Type a question, for example: \"Compare jail populations in NJ, NYC and Illinois over the last 10 years.\"",
      "Read the answer: findings, charts, tables and sources.",
      "Ask a follow-up; it remembers the places and years you asked about.",
    ],
    tip: "Every answer can be downloaded as a PDF.",
  },
  {
    href: "/compare",
    name: "Case comparison",
    forWhat: "See how one case would be handled under different states' rules.",
    steps: [
      "Pick your state, then add case documents or fill in the form.",
      "Check each fact the tool found against the document and click \"Use\".",
      "Compare the states in the table, then read each state's step-by-step section.",
    ],
    tip: "Files are read in your browser and never uploaded. Results show the rules, not a judge's decision.",
  },
  {
    href: "/psa",
    name: "PSA simulator",
    forWhat: "Learn how the Public Safety Assessment scores a person.",
    steps: [
      "Answer the nine questions about age, charge and record.",
      "See the failure-to-appear and new-arrest scores (1-6) and the violence flag.",
      "Use \"What would change the scores\" or add Profile B to compare two people.",
    ],
    tip: "Educational only: it uses the published factor weights, not court records.",
  },
  {
    href: "/investigations",
    name: "Investigations",
    forWhat: "Look for patterns and disparities in your own records.",
    steps: [
      "Click \"New investigation\" and upload a spreadsheet (CSV, TSV or Excel).",
      "Tell the tool what each column means (for example race, charge, release decision).",
      "Review the comparisons and disparity tests it runs.",
    ],
    tip: "Records are stored only on this server.",
  },
  {
    href: "/monitor",
    name: "Source monitor",
    forWhat: "Keep the site's data current.",
    steps: [
      "Click \"Check all sources now\" to look for changes on the official court and agency sites.",
      "New reports appear in a list for review before any figure is added.",
    ],
  },
];

export function UserGuide() {
  return (
    <section id="guide" className="mt-12 border-t border-rule pt-8 scroll-mt-4">
      <h2 className="text-2xl font-semibold">How to use Pretrial Atlas</h2>
      <p className="text-ink-2 mt-1 max-w-3xl">
        Seven tools, each for a different question. Start with the one that matches what you want to know.
      </p>

      <div className="mt-6 grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {TOOLS.map((t) => (
          <div key={t.name} className="bg-surface border border-rule rounded-xl p-5 flex flex-col">
            <h3 className="text-lg font-semibold">
              <Link href={t.href} className="hover:underline">
                {t.name}
              </Link>
            </h3>
            <p className="text-sm text-ink-2 mt-0.5">{t.forWhat}</p>
            <ol className="mt-3 space-y-1.5 text-sm list-decimal ml-5">
              {t.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            {t.tip && <p className="mt-3 text-xs text-ink-3">{t.tip}</p>}
            <Link href={t.href} className="mt-auto pt-4 text-sm text-accent hover:underline">
              Open {t.name} →
            </Link>
          </div>
        ))}
      </div>

      <div className="mt-6 grid md:grid-cols-3 gap-4 text-sm">
        <div className="rounded-xl bg-[#f6f7f8] p-4">
          <h3 className="font-semibold">Where the information comes from</h3>
          <p className="text-ink-2 mt-1">
            Official statutes, court rules, court opinions and agency reports. Every figure and rule links to its source.
            Anything not confirmed is labeled.
          </p>
        </div>
        <div className="rounded-xl bg-[#f6f7f8] p-4">
          <h3 className="font-semibold">Downloading PDFs</h3>
          <p className="text-ink-2 mt-1">
            Look for the &ldquo;Download PDF&rdquo; buttons. Each PDF includes the charts, tables and an APA reference list.
          </p>
        </div>
        <div className="rounded-xl bg-[#f6f7f8] p-4">
          <h3 className="font-semibold">Not legal advice</h3>
          <p className="text-ink-2 mt-1">
            Pretrial Atlas is a research tool. Laws change and local practice varies, so check the linked sources before
            relying on anything here.
          </p>
        </div>
      </div>
    </section>
  );
}

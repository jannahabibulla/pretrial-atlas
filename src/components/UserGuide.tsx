import Link from "next/link";
import { Icon, type IconName } from "./Icons";

interface Tool {
  icon: IconName;
  href: string;
  name: string;
  forWhat: string;
  steps: string[];
  tip?: string;
}

const TOOLS: Tool[] = [
  {
    href: "/",
    icon: "map",
    name: "State map",
    forWhat: "Find a state, then read its law and official statistics in depth.",
    steps: [
      "Click a state on the map to preview it; double-click (or use \"Jump to a state\") to open its page.",
      "Read the statutes, court rules and timeline of reforms, each linked to its source.",
      "Charts show numbered lines where reforms took effect, with a before-and-after test.",
    ],
    tip: "Use \"Download state report\" on a state page for a PDF with APA citations.",
  },
  {
    href: "/assistant",
    icon: "chat",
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
    icon: "scale",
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
    href: "/updates",
    icon: "bell",
    name: "Updates",
    forWhat: "See what's new in pretrial and summarize a new source.",
    steps: [
      "Browse the newest pretrial laws, court orders, official reports and court-site changes; filter by type or state.",
      "To summarize a report, article or court order, paste a link, upload a file or paste the text.",
      "Read the key points, figures, topics and states it mentions.",
    ],
    tip: "The 3 newest updates also appear at the top of this page. Summaries can be downloaded as a PDF.",
  },
  {
    href: "/investigations",
    icon: "search",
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
    href: "/psa",
    icon: "gauge",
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
    href: "/monitor",
    icon: "radar",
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
    <section id="guide" className="mt-16 scroll-mt-20">
      <p className="text-xs font-medium uppercase tracking-[0.12em] text-accent">User guide</p>
      <h2 className="text-3xl font-semibold mt-2">How to use Pretrial Atlas</h2>
      <p className="text-ink-2 mt-1 max-w-3xl">
        Each tool answers a different question. Start with the one that matches what you want to know.
      </p>

      <div className="mt-6 grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {TOOLS.map((t, i) => (
          <div key={t.name} className={`${i === TOOLS.length - 1 && TOOLS.length % 3 === 1 ? "md:col-span-2 xl:col-span-3" : ""} bg-surface border border-rule rounded-xl p-5 flex flex-col transition-shadow hover:shadow-[0_10px_30px_-15px_rgba(15,27,45,0.35)]`}>
            <div className="flex items-center gap-3">
              <span className="grid place-items-center h-10 w-10 rounded-xl bg-accent/10 text-accent">
                <Icon name={t.icon} />
              </span>
              <h3 className="text-lg font-semibold">
                <Link href={t.href} className="hover:underline">
                  {t.name}
                </Link>
              </h3>
            </div>
            <p className="text-sm text-ink-2 mt-3">{t.forWhat}</p>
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
        <div className="rounded-xl border border-rule bg-surface/60 p-4">
          <h3 className="font-semibold flex items-center gap-2"><Icon name="link" size={16} className="text-accent" />Where the information comes from</h3>
          <p className="text-ink-2 mt-1">
            Official statutes, court rules, court opinions and agency reports. Every figure and rule links to its source.
            Anything not confirmed is labeled.
          </p>
        </div>
        <div className="rounded-xl border border-rule bg-surface/60 p-4">
          <h3 className="font-semibold flex items-center gap-2"><Icon name="download" size={16} className="text-accent" />Downloading PDFs</h3>
          <p className="text-ink-2 mt-1">
            Look for the &ldquo;Download PDF&rdquo; buttons. Each PDF includes the charts, tables and an APA reference list.
          </p>
        </div>
        <div className="rounded-xl border border-rule bg-surface/60 p-4">
          <h3 className="font-semibold flex items-center gap-2"><Icon name="shield" size={16} className="text-accent" />Not legal advice</h3>
          <p className="text-ink-2 mt-1">
            Pretrial Atlas is a legal research tool. Laws change and local practice varies, so check the linked sources before
            relying on anything here.
          </p>
        </div>
      </div>
    </section>
  );
}

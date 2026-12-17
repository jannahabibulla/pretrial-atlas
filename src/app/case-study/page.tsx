import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { PageHeader } from "@/components/PageHeader";
import { Icon, type IconName } from "@/components/Icons";
import { getMergedStats, getMonitor, getReforms, getStates } from "@/lib/data";
import { RULES } from "@/lib/case/rules";

export const metadata: Metadata = {
  title: "Case study | Pretrial Atlas",
  description: "How and why Pretrial Atlas, a legal research tool for pretrial justice, was built: the problem, the users, the product decisions and what comes next.",
};

const SECTIONS = [
  ["glance", "At a glance"],
  ["problem", "The problem"],
  ["users", "Who it's for"],
  ["product", "What I built"],
  ["decisions", "Key product decisions"],
  ["how", "How it works"],
  ["metrics", "Measuring success"],
  ["limits", "Limits and risks"],
  ["next", "What's next"],
] as const;

export default function CaseStudyPage() {
  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader icon="doc" eyebrow="Product case study" title="Building Pretrial Atlas, a legal research tool">
        Pretrial Atlas is a legal research tool for the pretrial phase of criminal cases. This page covers why it exists, who it serves, the decisions behind it, and how I would measure and grow it.
      </PageHeader>

      <div className="grid lg:grid-cols-[200px_1fr] gap-10">
        <nav aria-label="On this page" className="hidden lg:block">
          <ol className="sticky top-24 space-y-1.5 text-sm border-l border-rule">
            {SECTIONS.map(([id, label]) => (
              <li key={id}>
                <a href={`#${id}`} className="block -ml-px border-l border-transparent pl-3 text-ink-3 hover:text-ink hover:border-ink-3">
                  {label}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="max-w-3xl space-y-14 leading-relaxed">
          <Section id="glance" title="At a glance">
            <dl className="grid sm:grid-cols-2 gap-4">
              <Fact label="Problem">
                Pretrial rules (who stays in jail before trial, and why) differ widely by state, and the facts are scattered
                across statutes, court rules and agency PDFs.
              </Fact>
              <Fact label="Users">Court and pretrial staff, researchers and students, and policy advocates and journalists.</Fact>
              <Fact label="Solution">
                A free legal research tool that brings each state&apos;s pretrial law and official data together, with tools that turn them into answers.
              </Fact>
              <Fact label="My role">
                Product, research and design, end to end. Built with an AI coding assistant (Claude Code) in Next.js and
                TypeScript.
              </Fact>
            </dl>
            <Suspense fallback={<div className="mt-6 h-24 rounded-xl bg-surface border border-rule animate-pulse" />}>
              <Numbers />
            </Suspense>
          </Section>

          <Section id="problem" title="The problem">
            <p>
              Before trial, a person who has been arrested but not convicted may be released, given conditions, asked to pay
              money bail, or held in jail. Each state answers this differently. New Jersey largely replaced money bail with a
              risk assessment; Illinois ended cash bail in 2023; other states still rely on money bail.
            </p>
            <p>
              The information needed to understand these systems is hard to use. Laws, court rules and statistics live on
              dozens of government sites, in different formats, with different definitions. Answering a simple question such
              as &ldquo;would this person have been released in another state?&rdquo; means reading several legal codes by hand.
            </p>
            <Callout>
              <strong>Core question:</strong> how might we make pretrial law and data easy to compare, without losing the
              accuracy and sources that legal work depends on?
            </Callout>
          </Section>

          <Section id="users" title="Who it's for">
            <div className="grid sm:grid-cols-3 gap-4">
              <Persona
                title="Court and pretrial staff"
                need="See how a case would be handled under other states' rules, and check current local data."
                tools="Case comparison, PSA simulator"
              />
              <Persona
                title="Researchers and students"
                need="Find sourced figures fast, compare places over time and cite them correctly."
                tools="Data assistant, state pages, PDF reports"
              />
              <Persona
                title="Advocates and journalists"
                need="Follow what is changing and test for patterns or disparities in records."
                tools="Updates, source summarizer, Investigations"
              />
            </div>
          </Section>

          <Section id="product" title="What I built">
            <p>Each tool answers one job a user needs done.</p>
            <div className="overflow-x-auto rounded-xl border border-rule bg-surface">
              <table className="w-full text-sm">
                <thead className="text-left text-ink-3 border-b border-rule">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Tool</th>
                    <th className="px-4 py-2.5 font-medium">The job it does</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {[
                    ["map", "/", "State map", "See every state's pretrial system at a glance, then read its law, data and reform timeline."],
                    ["chat", "/assistant", "Data assistant", "Ask a question in plain words and get charts, tables and sources."],
                    ["scale", "/compare", "Case comparison", "Run one case through six states' rules and see where each points."],
                    ["bell", "/updates", "Updates", "Follow new pretrial laws and data, and summarize any new source."],
                    ["search", "/investigations", "Investigations", "Upload records and test for patterns and disparities."],
                    ["gauge", "/psa", "PSA simulator", "Learn how the Public Safety Assessment scores a person."],
                    ["radar", "/monitor", "Source monitor", "Check official sites for new reports so the data stays current."],
                  ].map(([icon, href, name, job]) => (
                    <tr key={href}>
                      <td className="px-4 py-2.5 whitespace-nowrap">
                        <Link href={href} className="inline-flex items-center gap-2 font-medium text-accent hover:underline">
                          <Icon name={icon as IconName} size={16} />
                          {name}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-ink-2">{job}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="decisions" title="Key product decisions">
            <p>The choices that shaped the product, and the tradeoff behind each one.</p>
            <div className="space-y-4">
              <Decision n={1} title="Sources over generated answers">
                In legal work, a confident wrong answer is worse than no answer. Every figure and rule links to its official
                source, nothing is invented, and figures read automatically stay marked &ldquo;unreviewed&rdquo; until a person
                approves them. <Tradeoff>Slower to add data, but every claim can be checked.</Tradeoff>
              </Decision>
              <Decision n={2} title="Free by default, AI as an extra">
                Courts, nonprofits and students often can&apos;t pay for AI services. I built a data engine that answers
                questions without AI, and an extractive summarizer that quotes the source instead of rewriting it.
                <Tradeoff>Less flexible than a chatbot, but free, fast and never makes things up.</Tradeoff>
              </Decision>
              <Decision n={3} title="Privacy first for case files">
                Case documents describe real people. In Case comparison, files are read inside the user&apos;s browser and never
                uploaded or stored. <Tradeoff>Harder to build, but removes the biggest barrier to court staff trying it.</Tradeoff>
              </Decision>
              <Decision n={4} title="Show the rules, not a prediction">
                Case comparison shows where each state&apos;s rules point (must release, money bail possible, detention possible)
                with each step cited. It does not claim to predict what a judge would decide. The PSA simulator is labeled
                educational. <Tradeoff>A less dramatic headline, but honest about what the law can tell you.</Tradeoff>
              </Decision>
              <Decision n={5} title="Cutting a feature to stay focused">
                An early &ldquo;Document analysis&rdquo; tool overlapped with Case comparison and the summarizer, so I removed it.
                <Tradeoff>Fewer features, but a clearer product where each tool has one job.</Tradeoff>
              </Decision>
              <Decision n={6} title="Keep updates on topic">
                The first version of the updates feed surfaced an off-topic report that a monitored court site had posted. I
                added a pretrial-relevance check to both the feed and the monitor.
                <Tradeoff>A shorter feed, but one users can trust to be relevant.</Tradeoff>
              </Decision>
            </div>
          </Section>

          <Section id="how" title="How it works">
            <ol className="grid sm:grid-cols-4 gap-3 text-sm">
              {[
                ["Research", "Each state's statutes, court rules and official reports, saved with links and dates."],
                ["Monitor", "A checker visits the official sites and flags new pretrial reports and page changes."],
                ["Review", "New figures wait in a review list; nothing unreviewed is shown as verified."],
                ["Tools", "The map, assistant, comparison and reports all read from the same sourced data."],
              ].map(([t, d], i) => (
                <li key={t} className="rounded-xl border border-rule bg-surface p-4">
                  <span className="text-xs font-semibold text-accent">Step {i + 1}</span>
                  <p className="font-semibold mt-1">{t}</p>
                  <p className="text-ink-2 mt-1">{d}</p>
                </li>
              ))}
            </ol>
          </Section>

          <Section id="metrics" title="Measuring success">
            <p>
              The site has not been launched to users yet, so these are the measures I would track first, with the question
              each one answers.
            </p>
            <div className="overflow-x-auto rounded-xl border border-rule bg-surface">
              <table className="w-full text-sm">
                <thead className="text-left text-ink-3 border-b border-rule">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Goal</th>
                    <th className="px-4 py-2.5 font-medium">Metric</th>
                    <th className="px-4 py-2.5 font-medium">Question it answers</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule text-ink-2">
                  {[
                    ["Value", "Share of visitors who finish a case comparison or get an answer from the assistant", "Do people get to the useful part?"],
                    ["Trust", "Share of answers where the user opens a source link", "Do users check, and does the product make checking easy?"],
                    ["Freshness", "Days between a state publishing a report and it appearing on the site", "Is the data current?"],
                    ["Accuracy", "Errors reported per 100 figures", "Can people rely on it?"],
                    ["Retention", "Return visits by the same organization within 30 days", "Is it part of someone's work?"],
                  ].map(([g, m, q]) => (
                    <tr key={g}>
                      <td className="px-4 py-2.5 font-medium text-ink">{g}</td>
                      <td className="px-4 py-2.5">{m}</td>
                      <td className="px-4 py-2.5">{q}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Section>

          <Section id="limits" title="Limits and risks">
            <ul className="space-y-2 list-disc ml-5">
              <li>
                <strong>Legal review:</strong> the legal summaries are sourced but have not yet been reviewed by a lawyer. This
                is the most important gap before anyone relies on them.
              </li>
              <li>
                <strong>Coverage:</strong> Case comparison covers six states. All 50 have law summaries, but data depends on
                what each state publishes.
              </li>
              <li>
                <strong>No accounts yet:</strong> features that save data on the server need logins before a public launch.
              </li>
              <li>
                <strong>Not legal advice:</strong> local practice varies, so the site always points users back to the source.
              </li>
            </ul>
          </Section>

          <Section id="next" title="What's next">
            <div className="grid sm:grid-cols-3 gap-4">
              <Roadmap when="Now" items={["Interview 5 users: public defenders, court and pretrial staff, researchers", "Lawyer review of the six case-comparison states", "Add a feedback button on every answer"]} />
              <Roadmap when="Next" items={["Add the states users ask for most to Case comparison", "Accounts so organizations can save cases and datasets", "Email alerts for new updates in a chosen state"]} />
              <Roadmap when="Later" items={["Partner with a court or pretrial agency to pilot it", "Publish an open data download of all sourced figures"]} />
            </div>
            <Callout>
              <strong>Questions for the first user interviews:</strong> When did you last need to compare pretrial rules or
              data, and how did you do it? What would make you trust a tool like this enough to use it at work? What is
              missing that would make you come back?
            </Callout>
          </Section>
        </article>
      </div>
    </div>
  );
}

async function Numbers() {
  const [states, stats, reforms, monitor] = await Promise.all([getStates(), getMergedStats(), getReforms(), getMonitor()]);
  const figures = Object.values(stats).reduce((n, s) => n + s.metrics.length, 0);
  const items = [
    [states.length, "states with sourced law summaries"],
    [figures.toLocaleString(), "official pretrial figures"],
    [reforms.length, "reforms in state timelines"],
    [Object.keys(monitor).length, "official sources monitored"],
    [RULES.length, "states in Case comparison"],
  ];
  return (
    <dl className="mt-6 grid grid-cols-2 sm:grid-cols-5 gap-px overflow-hidden rounded-xl border border-rule bg-rule">
      {items.map(([v, l]) => (
        <div key={l} className="bg-surface px-4 py-3">
          <dd className="font-serif text-2xl font-semibold tabular-nums">{v}</dd>
          <dt className="text-xs text-ink-3 mt-0.5">{l}</dt>
        </div>
      ))}
    </dl>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-4">
      <h2 className="text-2xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-rule bg-surface p-4">
      <dt className="text-xs font-medium uppercase tracking-[0.1em] text-accent">{label}</dt>
      <dd className="mt-1 text-sm text-ink-2">{children}</dd>
    </div>
  );
}

function Persona({ title, need, tools }: { title: string; need: string; tools: string }) {
  return (
    <div className="rounded-xl border border-rule bg-surface p-4 text-sm">
      <p className="font-semibold">{title}</p>
      <p className="text-ink-2 mt-1">{need}</p>
      <p className="text-xs text-ink-3 mt-2">Uses: {tools}</p>
    </div>
  );
}

function Decision({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-4 rounded-xl border border-rule bg-surface p-4">
      <span className="grid place-items-center h-8 w-8 shrink-0 rounded-full bg-accent/10 text-accent text-sm font-semibold">{n}</span>
      <div>
        <h3 className="font-semibold">{title}</h3>
        <p className="text-sm text-ink-2 mt-1">{children}</p>
      </div>
    </div>
  );
}

function Tradeoff({ children }: { children: React.ReactNode }) {
  return <span className="block mt-2 text-xs text-ink-3"><span className="font-medium text-ink-2">Tradeoff:</span> {children}</span>;
}

function Callout({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border-l-4 border-accent bg-accent/5 px-4 py-3 text-sm">{children}</p>;
}

function Roadmap({ when, items }: { when: string; items: string[] }) {
  return (
    <div className="rounded-xl border border-rule bg-surface p-4 text-sm">
      <p className="text-xs font-semibold uppercase tracking-[0.1em] text-accent">{when}</p>
      <ul className="mt-2 space-y-1.5 list-disc ml-4 text-ink-2">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}

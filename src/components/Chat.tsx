"use client";
import { STATIC_SITE, sitePath } from "@/lib/site";
import type { AskData } from "@/lib/ask/run";
import { useEffect, useRef, useState } from "react";
import { Markdown } from "./Markdown";
import { DownloadPdfButton } from "./DownloadPdfButton";
import { AiOffNotice, useAiEnabled } from "./AiStatus";

type Msg = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = [
  "Compare changes in New Jersey, New York City and Illinois over the last 10 years",
  "Did New York's 2020 bail reform change the jail population?",
  "Release rates in New York City vs. outside NYC since 2019",
  "What are the detention hearing deadlines in Illinois vs. New Jersey?",
  "Maryland before and after the 2017 bail rule",
  "What data do you have?",
];

export function Chat({
  initialQuestion,
  endpoint = "/api/chat",
  fallbackEndpoint,
  suggestions = SUGGESTIONS,
  placeholder = "Ask to compare states, pull figures across years, or explain a rule…",
  reportTitle = "Pretrial Data Report",
  minHeight = "min-h-[calc(100vh-14rem)]",
}: {
  initialQuestion?: string;
  endpoint?: string;
  /** Used instead of the AI endpoint when no Claude key is set up. */
  fallbackEndpoint?: string;
  suggestions?: string[];
  placeholder?: string;
  reportTitle?: string;
  minHeight?: string;
}) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState(initialQuestion ?? "");
  const [busy, setBusy] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const aiStatus = useAiEnabled();
  const engine = aiStatus === false && !!fallbackEndpoint;
  const aiOff = aiStatus === false && !engine;

  useEffect(() => {
    if (messages.length) endRef.current?.scrollIntoView({ block: "end" });
  }, [messages]);

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy || aiOff) return;
    const next: Msg[] = [...messages, { role: "user", content: q }];
    setMessages([...next, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      if (engine && STATIC_SITE) {
        const [{ runAsk }, data] = await Promise.all([import("@/lib/ask/run"), loadAskData()]);
        const asks = next.filter((m) => m.role === "user").map((m) => m.content);
        setMessages([...next, { role: "assistant", content: runAsk(asks, data) }]);
        return;
      }
      const res = await fetch(engine ? fallbackEndpoint! : endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        const err = await res.json().catch(() => ({ error: res.statusText }));
        throw new Error(err.error);
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        setMessages([...next, { role: "assistant", content: acc }]);
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) {
        setMessages([
          ...next,
          {
            role: "assistant",
            content: `**Error:** ${e instanceof Error ? e.message : e}`,
          },
        ]);
      }
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  return (
    <div className={`flex flex-col ${minHeight}`}>
      <div className="flex-1 space-y-6 pb-6">
        {aiOff && <AiOffNotice feature="The AI assistant" />}
        {engine && messages.length === 0 && (
          <p className="text-xs text-ink-3">
            Answers come from the site&apos;s built-in data engine: official figures, charts, tables and before-and-after
            reform tests, each linked to its source. Name places, a topic and a time range.
          </p>
        )}
        {messages.length === 0 && !aiOff && (
          <div className="grid sm:grid-cols-2 gap-3">
            {suggestions.map((s) => (
              <button
                key={s}
                onClick={() => send(s)}
                className="text-left text-sm rounded-xl border border-rule bg-surface p-4 hover:border-ink-3 text-ink-2"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[80%] rounded-2xl bg-accent text-white px-4 py-2.5 text-[15px] whitespace-pre-wrap">
                {m.content}
              </div>
            </div>
          ) : (
            <div
              key={i}
              className="rounded-xl bg-surface border border-rule px-5 py-4"
            >
              {m.content ? <Markdown text={m.content} /> : <Thinking />}
              {m.content && !(busy && i === messages.length - 1) && (
                <div className="mt-3 pt-3 border-t border-rule">
                  <DownloadPdfButton
                    label="Download as PDF"
                    report={() =>
                      answerReport(
                        reportTitle,
                        messages[i - 1]?.content ?? "",
                        m.content,
                      )
                    }
                  />
                </div>
              )}
            </div>
          ),
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="sticky bottom-0 bg-paper pt-2 pb-4"
      >
        <div className="flex gap-2 items-end rounded-xl border border-rule bg-surface p-2 focus-within:border-ink-3">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send(input);
              }
            }}
            rows={2}
            placeholder={aiOff ? "AI is turned off" : placeholder}
            disabled={aiOff}
            className="flex-1 resize-none bg-transparent px-2 py-1.5 text-[15px] outline-none"
            aria-label="Message"
          />
          {busy ? (
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="rounded-lg border border-rule px-4 py-2 text-sm"
            >
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim() || aiOff}
              className="rounded-lg bg-accent text-white px-4 py-2 text-sm font-medium disabled:opacity-50"
            >
              Send
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

function answerReport(title: string, question: string, answer: string) {
  const short = question.length > 90 ? `${question.slice(0, 87)}…` : question;
  return {
    title,
    subtitle: short,
    markdown: `**Question.** ${question}\n\n${answer}`,
  };
}

function Thinking() {
  return (
    <div className="text-sm text-ink-3 animate-pulse">
      Reading the state data…
    </div>
  );
}

let askData: Promise<AskData> | null = null;
function loadAskData() {
  return (askData ??= fetch(sitePath("/api/ask-data")).then((r) => {
    if (!r.ok) throw new Error("Could not load the data.");
    return r.json() as Promise<AskData>;
  }));
}

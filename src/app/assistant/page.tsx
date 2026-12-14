import { Suspense } from "react";
import { Chat } from "@/components/Chat";

export default function AssistantPage(props: PageProps<"/assistant">) {
  return (
    <div className="mx-auto max-w-4xl px-6 py-8">
      <h1 className="text-3xl font-semibold">Data assistant</h1>
      <p className="text-ink-2 mt-2 mb-6 leading-relaxed">
        Ask a data question, such as comparing states or cities over a span of years or testing whether a reform changed
        things. You get a written answer with charts, tables and sources, and you can download any answer as a PDF with
        APA citations.
      </p>
      <Suspense fallback={null}>
        <ChatWithQuery searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function ChatWithQuery({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const q = (await searchParams).q;
  return <Chat initialQuestion={typeof q === "string" ? q : undefined} fallbackEndpoint="/api/ask" />;
}

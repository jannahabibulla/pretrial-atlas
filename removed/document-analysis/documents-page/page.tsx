import { Suspense } from "react";
import { DocumentAnalyzer } from "@/components/DocumentAnalyzer";

export default function DocumentsPage(props: PageProps<"/documents">) {
  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <h1 className="text-3xl font-semibold">Document analysis</h1>
      <p className="text-ink-2 mt-2 mb-6 max-w-3xl leading-relaxed">
        Upload a complaint, detention motion, release order or case summary and choose a state. The analysis places the
        document within that state&apos;s pretrial statutes, court rules and statewide figures.
      </p>
      <Suspense fallback={null}>
        <WithState searchParams={props.searchParams} />
      </Suspense>
    </div>
  );
}

async function WithState({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const s = (await searchParams).state;
  return <DocumentAnalyzer initialState={typeof s === "string" ? s.toUpperCase() : undefined} />;
}

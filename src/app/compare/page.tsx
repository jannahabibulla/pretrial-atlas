import { CaseComparison } from "@/components/case/CaseComparison";
import { PageHeader } from "@/components/PageHeader";

export default function ComparePage() {
  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader icon="scale" eyebrow="One case, many states" title="Case comparison">
        Enter one case, or add its documents, and see where each state&apos;s pretrial rules point: whether the person must
        be released, whether money bail can be set, whether they can be held without bail, and what a risk assessment would
        estimate.
      </PageHeader>
      <div className="-mt-2 max-w-3xl rounded-lg border border-rule bg-[#f6f7f8] p-3 text-xs text-ink-2 leading-relaxed">
        <strong className="text-ink">Read this first.</strong> This shows what each state&apos;s statutes, court rules and
        published frameworks say about a case like this. It does not predict what a judge would decide, and it is not legal
        advice or a release recommendation. Many rules depend on the exact statute charged and on local practice. Documents
        you add are read in your browser and are not uploaded or saved.
      </div>
      <div className="mt-6">
        <CaseComparison />
      </div>
    </div>
  );
}

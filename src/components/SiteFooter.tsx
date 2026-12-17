import Link from "next/link";
import { Logo, NAV } from "./Brand";

export function SiteFooter() {
  return (
    <footer className="mt-16 bg-[#0f1b2d] text-[#b9c3d3]">
      <div className="mx-auto max-w-7xl px-6 py-12 grid gap-10 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo light />
          <p className="mt-4 text-sm leading-relaxed max-w-sm">
            A legal research tool covering pretrial law, official statistics and decision tools for all 50 states, so researchers, practitioners and the
            public can see how pretrial release works and whether it&apos;s working.
          </p>
        </div>
        <div>
          <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-white">Tools</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="hover:text-white">
                  {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.12em] text-white">About the data</h2>
          <ul className="mt-3 space-y-2 text-sm leading-relaxed">
            <li>Every figure and rule links to the official statute, court rule or report it comes from.</li>
            <li>Figures read automatically from new reports are labeled until reviewed.</li>
            <li>
              <Link href="/#guide" className="hover:text-white underline">
                How to use this site
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto max-w-7xl px-6 py-5 text-xs text-[#8592a6]">
          Pretrial Atlas provides legal information and public court data for research. It is not legal advice.
        </div>
      </div>
    </footer>
  );
}

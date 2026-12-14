"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";

const NAV = [
  { href: "/", label: "State map" },
  { href: "/investigations", label: "Investigations" },
  { href: "/assistant", label: "Data assistant" },
  { href: "/psa", label: "PSA simulator" },
  { href: "/compare", label: "Case comparison" },
  { href: "/monitor", label: "Source monitor" },
];

export function SiteHeader() {
  return (
    <header className="border-b border-rule bg-surface">
      <div className="mx-auto max-w-7xl px-6 h-14 flex items-center gap-8">
        <Link href="/" className="font-serif text-lg font-semibold tracking-tight text-ink">
          Pretrial Atlas
          <span className="hidden md:inline font-sans text-xs font-normal text-ink-3 ml-2">Pretrial oversight</span>
        </Link>
        <nav className="flex gap-1 text-sm overflow-x-auto">
          <Suspense fallback={<NavLinks path="" />}>
            <ActiveNavLinks />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}

function ActiveNavLinks() {
  return <NavLinks path={usePathname()} />;
}

function NavLinks({ path }: { path: string }) {
  return (
    <>
          {NAV.map((n) => {
            const active = n.href === "/" ? path === "/" || path.startsWith("/states") : path.startsWith(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={`px-3 py-1.5 rounded-md whitespace-nowrap ${
                  active ? "bg-paper text-ink font-medium" : "text-ink-2 hover:text-ink"
                }`}
              >
                {n.label}
              </Link>
            );
          })}
    </>
  );
}

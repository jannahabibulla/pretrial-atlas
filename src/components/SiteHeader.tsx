"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { Logo, NAV } from "./Brand";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-rule bg-surface/85 backdrop-blur supports-[backdrop-filter]:bg-surface/75">
      <div className="mx-auto max-w-7xl px-6 h-16 flex items-center gap-4 xl:gap-8">
        <Link href="/" aria-label="Pretrial Atlas home" className="shrink-0">
          <Logo />
        </Link>
        <nav className="flex gap-0.5 xl:gap-1 text-[13px] xl:text-sm overflow-x-auto -mb-px h-full items-stretch">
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
            aria-current={active ? "page" : undefined}
            className={`px-2 xl:px-3 flex items-center whitespace-nowrap border-b-2 transition-colors ${
              active ? "border-accent text-ink font-medium" : "border-transparent text-ink-2 hover:text-ink hover:border-rule"
            }`}
          >
            {n.label}
          </Link>
        );
      })}
    </>
  );
}

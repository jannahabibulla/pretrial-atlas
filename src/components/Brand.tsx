import { Icon } from "./Icons";

export const NAV = [
  { href: "/", label: "State map" },
  { href: "/assistant", label: "Data assistant" },
  { href: "/compare", label: "Case comparison" },
  { href: "/updates", label: "Updates" },
  { href: "/investigations", label: "Investigations" },
  { href: "/psa", label: "PSA simulator" },
  { href: "/monitor", label: "Source monitor" },
  { href: "/case-study", label: "Case study" },
];

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="grid place-items-center h-8 w-8 rounded-lg bg-accent text-white shadow-sm">
        <Icon name="logo" size={18} />
      </span>
      <span className={`font-serif text-lg font-semibold tracking-tight ${light ? "text-white" : "text-ink"}`}>Pretrial Atlas</span>
    </span>
  );
}

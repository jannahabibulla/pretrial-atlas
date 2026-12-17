import { Icon, type IconName } from "./Icons";

/** Shared page title block: icon, eyebrow, serif title and a short description. */
export function PageHeader({
  icon,
  eyebrow,
  title,
  children,
  action,
}: {
  icon: IconName;
  eyebrow: string;
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 mb-6 border-b border-rule">
      <div className="max-w-3xl">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-accent">
          <span className="grid place-items-center h-7 w-7 rounded-lg bg-accent/10">
            <Icon name={icon} size={16} />
          </span>
          {eyebrow}
        </div>
        <h1 className="text-3xl sm:text-4xl font-semibold mt-3">{title}</h1>
        {children && <div className="text-ink-2 mt-2 leading-relaxed">{children}</div>}
      </div>
      {action}
    </header>
  );
}

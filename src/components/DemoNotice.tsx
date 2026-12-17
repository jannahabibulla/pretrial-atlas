import { DEMO_MESSAGE } from "@/lib/demo";
import { Icon } from "./Icons";

export function DemoNotice({ children }: { children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex gap-3 rounded-xl border border-[#e6d3a8] bg-[#fbf6ea] px-4 py-3 text-sm text-[#5c4413]">
      <Icon name="shield" size={18} className="shrink-0 mt-0.5" />
      <div>
        <p className="font-medium">Online demo</p>
        <p className="mt-0.5">{children ?? DEMO_MESSAGE}</p>
      </div>
    </div>
  );
}

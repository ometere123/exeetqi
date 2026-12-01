import { Check, X, HelpCircle, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { TONE_OF, type Tone } from "@exeetqi/report/vocab";

const styles: Record<Tone, { cls: string; Icon: typeof Check }> = {
  solid: { cls: "bg-ink text-bg border-ink", Icon: Check },
  calc: { cls: "bg-sheet text-ink border-ink shadow-[inset_0_0_0_2px_var(--color-sheet),inset_0_0_0_3px_var(--color-ink)]", Icon: Check },
  fail: { cls: "hatch-fail text-white border-fail border-[3px]", Icon: X },
  unv: { cls: "bg-sheet text-ink border-dashed border-ink", Icon: HelpCircle },
  nr: { cls: "bg-transparent text-ink-2 border-dotted border-ink-2 font-normal", Icon: Minus },
};
/** Status = shape + text + icon. Colour is redundant by design. */
export function Stamp({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  const { cls, Icon } = styles[tone];
  return (
    <span className={cn("label inline-flex min-h-8 items-center gap-2 border-2 px-2.5 py-1 text-[12px] leading-tight", cls, className)}>
      <Icon aria-hidden className="size-4 shrink-0" strokeWidth={2.6} />
      <span>{children}</span>
    </span>
  );
}
export const DimStamp = ({ state }: { state: string }) => <Stamp tone={TONE_OF[state] ?? "nr"}>{state}</Stamp>;

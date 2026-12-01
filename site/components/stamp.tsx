import { Check, X, HelpCircle, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
import { TONE_OF, type Tone } from "@exeetqi/report/vocab";

const styles: Record<Tone, { cls: string; Icon: typeof Check }> = {
  solid: { cls: "bg-teal text-sheet border-teal", Icon: Check },
  calc: { cls: "bg-sheet text-teal border-teal shadow-[inset_0_0_0_2px_var(--color-sheet),inset_0_0_0_3px_var(--color-teal)]", Icon: Check },
  fail: { cls: "stamp-fail-bg text-white border-rust border-[3px]", Icon: X },
  unv: { cls: "bg-sheet text-ochre border-dashed", Icon: HelpCircle },
  nr: { cls: "bg-transparent text-slate border-dotted font-normal", Icon: Minus },
};
/** Status = shape + text + icon. Colour is redundant by design. */
export function Stamp({ tone, children, className }: { tone: Tone; children: React.ReactNode; className?: string }) {
  const { cls, Icon } = styles[tone];
  return (
    <span className={cn("inline-flex min-h-8 items-center gap-2 border-2 px-2.5 py-0.5 font-mono text-[13px] font-medium uppercase leading-tight tracking-[0.08em] whitespace-normal sm:whitespace-nowrap", cls, className)}>
      <Icon aria-hidden className="size-4 shrink-0" strokeWidth={2.4} />
      <span>{children}</span>
    </span>
  );
}
export const DimStamp = ({ state }: { state: string }) => <Stamp tone={TONE_OF[state] ?? "nr"}>{state}</Stamp>;

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

// Derived from shadcn/ui's button (MIT): same Slot + cva structure and focus behaviour, restyled to the register identity
// (square corners, ruled borders, mono labels, 44px minimum target).
const button = cva(
  "inline-flex min-h-11 min-w-11 items-center justify-center gap-2 border px-4 font-mono text-xs font-medium uppercase tracking-[0.08em] transition-colors disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "border-ink bg-ink text-paper hover:bg-ink-2",
        outline: "border-ink bg-sheet text-ink hover:bg-paper-2",
        ghost: "border-transparent text-ink hover:border-hair hover:bg-paper-2",
      },
    },
    defaultVariants: { variant: "outline" },
  },
);
export function Button({ className, variant, asChild = false, ...props }: React.ComponentProps<"button"> & VariantProps<typeof button> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp data-slot="button" className={cn(button({ variant }), className)} {...props} />;
}

import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

// Behaviour from shadcn/ui's button (MIT: Slot + cva). All styling is Exeetqi's: square, 2 px ink, mono labels, 44 px target.
const button = cva(
  "label inline-flex min-h-11 min-w-11 items-center justify-center gap-2 border-2 border-ink px-4 no-underline transition-colors duration-150 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        solid: "bg-ink text-bg hover:bg-tag hover:text-ink",
        outline: "bg-transparent text-ink hover:bg-ink hover:text-bg",
        quiet: "border-transparent px-2 underline decoration-1 underline-offset-4 hover:border-ink",
      },
      onDark: { true: "border-bg text-bg hover:bg-tag hover:text-ink hover:border-tag", false: "" },
    },
    defaultVariants: { variant: "outline", onDark: false },
  },
);
export function Button({ className, variant, onDark, asChild = false, ...props }: React.ComponentProps<"button"> & VariantProps<typeof button> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp data-slot="button" className={cn(button({ variant, onDark }), className)} {...props} />;
}

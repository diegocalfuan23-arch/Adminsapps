import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex w-fit shrink-0 items-center justify-center gap-1 overflow-hidden rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap [&>svg]:pointer-events-none [&>svg]:size-3", {
  variants: {
    variant: {
      soft: "border-transparent bg-lav text-primary",
      success: "border-transparent bg-[#e3f9ee] text-[#0b7a46]",
      warning: "border-transparent bg-[#fff1d6] text-[#8a5a00]",
      danger: "border-transparent bg-[#fdecef] text-[#b3122e]",
      info: "border-transparent bg-[#eef4ff] text-[#1d4b85]",
      muted: "border-transparent bg-[#f1effe] text-[#5f5a85]",
    },
    size: {
      default: "",
      pill: "gap-1.5 rounded-full px-2.5 py-1 text-[12.5px] font-semibold",
    },
  },
  defaultVariants: { variant: "soft", size: "default" },
});

const PUNTO: Record<NonNullable<VariantProps<typeof badgeVariants>["variant"]>, string> = {
  soft: "bg-primary",
  success: "bg-[#1faa63]",
  warning: "bg-[#e0a100]",
  danger: "bg-[#c8102e]",
  info: "bg-[#5b86c5]",
  muted: "bg-[#b9b4d6]",
};

function Badge({ className, variant, size, dot = false, children, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants> & { dot?: boolean }) {
  return (
    <span data-slot="badge" className={cn(badgeVariants({ variant, size }), className)} {...props}>
      {dot ? <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", PUNTO[variant ?? "soft"])} /> : null}
      {children}
    </span>
  );
}

export { Badge };

"use client";

import * as React from "react";
import { Progress as ProgressPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";

/** Barra de avance del panel: pista lila y barra redondeada del color indicado. */
function Progress({ className, tone = "primary", value, ...props }: React.ComponentProps<typeof ProgressPrimitive.Root> & { tone?: "primary" | "success" | "warning" | "danger" }) {
  return (
    <ProgressPrimitive.Root data-slot="progress" className={cn("relative h-2 w-full overflow-hidden rounded-full bg-lav", className)} value={value} {...props}>
      <ProgressPrimitive.Indicator
        data-slot="progress-indicator"
        className={cn("h-full w-full flex-1 rounded-full transition-all duration-500 ease-out", tone === "success" ? "bg-[#1faa63]" : tone === "warning" ? "bg-[#e0a100]" : tone === "danger" ? "bg-[#c8102e]" : "bg-primary")}
        style={{ transform: `translateX(-${100 - (value || 0)}%)` }}
      />
    </ProgressPrimitive.Root>
  );
}

export { Progress };

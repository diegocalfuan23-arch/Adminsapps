import * as React from "react";

import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "field-sizing-content min-h-16 w-full rounded-lg border border-[#ebe8f7] bg-white px-3 py-2.5 text-[14px] leading-relaxed shadow-[0_1px_2px_rgb(29_15_134/0.04)] outline-none transition-[color,box-shadow] placeholder:text-[#b4b0c8] focus-visible:border-primary/50 focus-visible:ring-[3px] focus-visible:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };

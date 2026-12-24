import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

const buttonVariants = cva("inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-sm font-medium whitespace-nowrap no-underline outline-none transition-all focus-visible:ring-[3px] focus-visible:ring-primary/30 active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4", {
  variants: {
    variant: {
      default: "bg-primary text-primary-foreground shadow-[0_1px_2px_rgb(29_15_134/0.25),inset_0_1px_0_rgb(255_255_255/0.14)] hover:bg-[#2c05d1]",
      outline: "border border-[#ebe8f7] bg-white shadow-[0_1px_2px_rgb(29_15_134/0.05)] hover:border-[#cfcbe6] hover:bg-[#faf9ff] hover:text-deep",
      ghost: "hover:bg-[#f3f0ff] hover:text-primary",
      /** Acción secundaria de la marca: lila suave que se enciende al pasar el mouse. */
      soft: "bg-lav text-primary hover:bg-primary hover:text-white focus-visible:ring-primary/25",
      /** Enlace de acción en pies de tarjeta (sin subrayado, con flecha). */
      destructive: "bg-[#c8102e] text-white shadow-[0_1px_2px_rgb(200_16_46/0.3),inset_0_1px_0_rgb(255_255_255/0.14)] hover:bg-[#a50d26] focus-visible:ring-[#c8102e]/25",
      linkArrow: "h-auto !px-0 font-semibold text-primary hover:text-deep [&_svg]:transition-transform hover:[&_svg]:-translate-y-0.5 hover:[&_svg]:translate-x-0.5",
    },
    size: {
      default: "h-9 px-4 py-2 has-[>svg]:px-3",
      sm: "h-8 rounded-md gap-1.5 px-3 has-[>svg]:px-2.5",
      icon: "size-9",
      lg: "h-10 rounded-md px-6 has-[>svg]:px-4",
      /** Botón de panel: 36 px, esquinas de 12 px. */
      panel: "h-9 rounded-xl px-4 text-[13px] font-semibold has-[>svg]:px-3",
    },
  },
  defaultVariants: { variant: "default", size: "default" },
});

function Button({ className, variant, size, asChild = false, ...props }: React.ComponentProps<"button"> & VariantProps<typeof buttonVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "button";
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };

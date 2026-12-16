"use client";

import * as React from "react";
import { Avatar as AvatarPrimitive } from "radix-ui";

import { cn } from "@/lib/utils";

/** `rounded`: cuadrado con esquinas de 12 px (comités, organizaciones). */
function Avatar({ className, shape = "circle", ...props }: React.ComponentProps<typeof AvatarPrimitive.Root> & { shape?: "circle" | "rounded" }) {
  return <AvatarPrimitive.Root data-slot="avatar" className={cn("relative flex size-8 shrink-0 overflow-hidden rounded-full", shape === "rounded" && "rounded-xl [&>[data-slot=avatar-fallback]]:rounded-xl", className)} {...props} />;
}

function AvatarFallback({ className, ...props }: React.ComponentProps<typeof AvatarPrimitive.Fallback>) {
  return <AvatarPrimitive.Fallback data-slot="avatar-fallback" className={cn("flex size-full items-center justify-center rounded-full bg-lav text-[12px] font-bold text-primary", className)} {...props} />;
}

export { Avatar, AvatarFallback };

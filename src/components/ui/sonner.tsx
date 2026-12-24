"use client";

import { Toaster as Sonner, type ToasterProps } from "sonner";

/** Toaster de shadcn (sin next-themes: el panel usa tema claro). */
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "!rounded-xl !border-[#e4def9] !shadow-[0_12px_32px_-12px_rgb(29_15_134/0.35)] !text-[13.5px]",
          title: "!text-deep !font-semibold",
          description: "!text-muted-foreground",
        },
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
        } as React.CSSProperties
      }
      {...props}
    />
  );
}

export { Toaster };

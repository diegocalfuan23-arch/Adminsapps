import { cn } from "@/lib/utils";

/** La marca de Facilapr: una «f» blanca en cursiva sobre el violeta. Va dibujada aquí para no depender de un archivo ni de una fuente. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" role="img" aria-label="Facilapr" className={cn("size-[38px] shrink-0 rounded-xl", className)}>
      <rect width="32" height="32" rx="7" fill="#3607F2" />
      <text x="16" y="23" textAnchor="middle" fontFamily="Georgia, 'Times New Roman', serif" fontSize="22" fontStyle="italic" fontWeight="bold" fill="#ffffff" letterSpacing="-1">
        f
      </text>
    </svg>
  );
}

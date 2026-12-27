"use client";

import { useId } from "react";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** The logo mark and name. The image also contains the name in tiny letters, so only its top part is shown. */
export function Brand({ className, compact = false }: { className?: string; compact?: boolean }) {
  const t = useT();
  return (
    <span className={cn("flex shrink-0 items-center gap-2 whitespace-nowrap text-xl leading-none", className)}>
      <span
        aria-hidden
        className="h-8 w-8 shrink-0 bg-[url('/logo.png')] bg-[length:45px_auto] bg-[position:-7px_0] bg-no-repeat"
      />
      <span className={cn(compact && "max-sm:sr-only")}>
        <span className="font-bold text-[#F69836]">{t("Bharat")}</span>
        <span className="text-[#2F87C7]">{t("Docs")}</span>
      </span>
    </span>
  );
}

const PETALS = [0, 45, 90, 135, 180, 225, 270, 315];

/** A border of flowers and diamonds, after the hand-printed edges of Ajrakh cloth. */
export function PrintBorder({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden className={cn("block h-3.5 w-full print:hidden", className)}>
      <defs>
        <pattern id={id} width="28" height="14" patternUnits="userSpaceOnUse">
          <rect width="28" height="14" fill="hsl(var(--print-ground))" />
          <path d="M0 1h28M0 13h28" stroke="hsl(var(--print-madder))" strokeWidth="2" />
          <g transform="translate(7 7)">
            {PETALS.map((angle) => (
              <ellipse key={angle} cy="-2.6" rx="0.95" ry="1.7" fill="hsl(var(--print-cloth))" transform={`rotate(${angle})`} />
            ))}
            <circle r="1" fill="hsl(var(--print-marigold))" />
          </g>
          <path d="M21 3.2 24.8 7 21 10.8 17.2 7Z" fill="hsl(var(--print-marigold))" />
          <path d="M21 5.3 22.7 7 21 8.7 19.3 7Z" fill="hsl(var(--print-ground))" />
          <path d="M14 5.8v2.4M28 5.8v2.4M0 5.8v2.4" stroke="hsl(var(--print-cloth))" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

/** The all-over version of the same print, for large surfaces. */
export function PrintField({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden className={cn("absolute inset-0 h-full w-full", className)}>
      <defs>
        <pattern id={id} width="72" height="72" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="hsl(var(--print-cloth))" strokeWidth="1">
            <path d="M36 0 72 36 36 72 0 36Z" />
            <circle cx="36" cy="36" r="17" strokeDasharray="1 3.45" strokeWidth="2" strokeLinecap="round" />
          </g>
          {[[36, 36], [0, 0], [72, 0], [0, 72], [72, 72]].map(([x, y]) => (
            <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
              {PETALS.map((angle) => (
                <path key={angle} d="M0-3.5C2.6-6 2.4-10 0-12.5-2.4-10-2.6-6 0-3.5Z" fill="hsl(var(--print-cloth))" transform={`rotate(${angle})`} />
              ))}
              <circle r="2" fill="hsl(var(--print-marigold))" />
            </g>
          ))}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

const RINGS = [
  { count: 24, petal: "M0-78C5-84 5-91 0-98-5-91-5-84 0-78Z", color: "--print-madder" },
  { count: 16, petal: "M0-46C13-56 11-68 0-77-11-68-13-56 0-46Z", color: "--print-ground" },
  { count: 16, petal: "M0-50C7-57 6-64 0-70-6-64-7-57 0-50Z", color: "--print-marigold" },
  { count: 8, petal: "M0-17C13-26 11-37 0-45-11-37-13-26 0-17Z", color: "--print-madder" },
  { count: 8, petal: "M0-20C6-26 5-33 0-38-5-33-6-26 0-20Z", color: "--print-cloth" },
];

/** One large flower from the same print. */
export function Mandala({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="-100 -100 200 200" className={className}>
      {RINGS.map(({ count, petal, color }, ring) =>
        Array.from({ length: count }, (_, i) => (
          <path key={`${ring}-${i}`} d={petal} fill={`hsl(var(${color}))`} transform={`rotate(${((i + (ring === 0 ? 0.5 : 0)) * 360) / count})`} />
        )),
      )}
      <circle r="47" fill="none" stroke="hsl(var(--print-marigold))" strokeWidth="1.5" />
      <circle r="13" fill="hsl(var(--print-marigold))" />
      <circle r="6" fill="hsl(var(--print-madder))" />
    </svg>
  );
}

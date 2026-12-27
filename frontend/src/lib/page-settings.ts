import { useCallback, useEffect, useState } from "react";
import { useRoom } from "@/app/documents/[documentId]/room";

/** Width and height in millimetres, upright. */
export const PAGE_SIZES = {
  A4: [210, 297],
  Letter: [215.9, 279.4],
  Legal: [215.9, 355.6],
  A3: [297, 420],
  A5: [148, 210],
} as const;

/** Top and bottom, then left and right, in millimetres. */
export const MARGINS = {
  Normal: [25.4, 25.4],
  Narrow: [12.7, 12.7],
  Moderate: [25.4, 19.1],
  Wide: [25.4, 50.8],
} as const;

export interface PageSettings {
  size: keyof typeof PAGE_SIZES;
  isLandscape: boolean;
  margins: keyof typeof MARGINS;
  columns: number;
  color: string | null;
  hasBorder: boolean;
  watermark: string;
}

const DEFAULTS: PageSettings = { size: "A4", isLandscape: false, margins: "Moderate", columns: 1, color: null, hasBorder: false, watermark: "" };

/** Other people's browsers write these, so anything unexpected falls back to the default. */
export function readPageSettings(raw: Record<string, unknown>): PageSettings {
  return {
    size: String(raw.size) in PAGE_SIZES ? (raw.size as PageSettings["size"]) : DEFAULTS.size,
    isLandscape: raw.isLandscape === true,
    margins: String(raw.margins) in MARGINS ? (raw.margins as PageSettings["margins"]) : DEFAULTS.margins,
    columns: raw.columns === 2 || raw.columns === 3 ? raw.columns : 1,
    color: /^#[0-9a-f]{6}$/i.test(String(raw.color)) ? String(raw.color) : null,
    hasBorder: raw.hasBorder === true,
    watermark: typeof raw.watermark === "string" ? raw.watermark.slice(0, 40) : "",
  };
}

export function pageDimensions({ size, isLandscape, margins }: PageSettings) {
  const [short, long] = PAGE_SIZES[size];
  const [vertical, horizontal] = MARGINS[margins];
  return { width: isLandscape ? long : short, height: isLandscape ? short : long, vertical, horizontal };
}

/** Kept inside the shared document, so everyone sees the same page. */
export function usePageSettings() {
  const map = useRoom().document.getMap("page");
  const [settings, setSettings] = useState(() => readPageSettings(map.toJSON()));

  useEffect(() => {
    const update = () => setSettings(readPageSettings(map.toJSON()));
    update();
    map.observe(update);
    return () => map.unobserve(update);
  }, [map]);

  const change = useCallback(
    (changes: Partial<PageSettings>) => {
      for (const [name, value] of Object.entries(changes)) map.set(name, value);
    },
    [map],
  );
  return [settings, change] as const;
}

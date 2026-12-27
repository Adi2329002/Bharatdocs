"use client";

import { createContext, type ReactNode, useContext, useRef, useState } from "react";
import { CheckIcon, ChevronDownIcon, type LucideIcon } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** "large" has its name below, "row" beside it, and "icon" only in the tooltip. On phones all are one finger-sized row. */
type Look = "large" | "row" | "icon";

const base =
  "flex shrink-0 items-center rounded transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40";
const looks: Record<Look, string> = {
  large: "h-[62px] min-w-[52px] flex-col justify-start gap-1 px-1.5 pt-1.5 text-[11px] leading-tight max-sm:h-10 max-sm:flex-row max-sm:justify-center max-sm:px-2 max-sm:pt-0 max-sm:text-sm",
  row: "h-7 gap-1.5 px-1.5 text-xs whitespace-nowrap max-sm:h-10 max-sm:px-2.5 max-sm:text-sm",
  icon: "h-7 min-w-7 justify-center px-1 max-sm:h-10 max-sm:min-w-10",
};

/** A named part of a tab. Controls stand in two rows, or one if they are large. On phones there is only one row, without the names. */
export function Group({ label: name, className, children }: { label: string; className?: string; children: ReactNode }) {
  const label = useT()(name);
  return (
    <div role="group" aria-label={label} className={cn("flex shrink-0 flex-col justify-between border-e border-border px-2 last:border-e-0 max-sm:px-1", className)}>
      <div className="flex h-[62px] items-center gap-1 max-sm:h-10">{children}</div>
      <div aria-hidden className="pt-0.5 text-center text-[11px] leading-4 text-muted-foreground max-sm:hidden">{label}</div>
    </div>
  );
}

export const Rows = ({ children }: { children: ReactNode }) => <div className="flex flex-col gap-1 max-sm:flex-row max-sm:items-center">{children}</div>;
export const Row = ({ className, children }: { className?: string; children: ReactNode }) => <div className={cn("flex items-center gap-0.5", className)}>{children}</div>;

function Face({ icon: Icon, label, look, swatch, hasMenu }: { icon: LucideIcon; label: string; look: Look; swatch?: string | null; hasMenu?: boolean }) {
  const arrow = hasMenu && <ChevronDownIcon aria-hidden className="size-3 shrink-0 text-muted-foreground" />;
  return (
    <>
      <span className="relative flex">
        <Icon className={look === "large" ? "size-6 text-primary max-sm:size-5" : "size-[17px] max-sm:size-5"} strokeWidth={look === "large" ? 1.6 : 2} />
        {swatch !== undefined && <span className="absolute -bottom-1 start-0 h-[3px] w-full rounded-full" style={{ background: swatch ?? "currentColor" }} />}
      </span>
      {look === "large" ? (
        <span className="flex min-w-min max-w-[84px] items-center gap-0.5 text-center">{label}{arrow}</span>
      ) : (
        <>{look === "row" && label}{arrow}</>
      )}
    </>
  );
}

interface ControlProps {
  icon: LucideIcon;
  label: string;
  look?: Look;
  /** Shown in the tooltip, for example "Ctrl+B". */
  keys?: string;
  active?: boolean;
  disabled?: boolean;
}

function WithTip({ label, keys, children }: { label: string; keys?: string; children: ReactNode }) {
  return (
    <Tooltip>
      {children}
      <TooltipContent side="bottom" className="border border-border bg-popover text-xs text-popover-foreground">{keys ? `${label} (${keys})` : label}</TooltipContent>
    </Tooltip>
  );
}

export function Tool({ icon, label: name, look = "icon", keys, active, disabled, onClick }: ControlProps & { onClick: () => void }) {
  const label = useT()(name);
  return (
    <WithTip label={label} keys={keys}>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-pressed={active}
          disabled={disabled}
          // Keeps the cursor in the text, which also keeps the keyboard open on phones.
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClick}
          className={cn(base, looks[look], active ? "bg-primary/15 text-primary" : "hover:bg-secondary")}
        >
          <Face icon={icon} label={label} look={look} />
        </button>
      </TooltipTrigger>
    </WithTip>
  );
}

const CloseMenu = createContext<() => void>(() => {});
export const useCloseMenu = () => useContext(CloseMenu);

export function Menu({ icon, label: name, look = "icon", keys, active, disabled, swatch, width = "w-56", children }: ControlProps & { swatch?: string | null; width?: string; children: ReactNode }) {
  const label = useT()(name);
  const [isOpen, setIsOpen] = useState(false);
  const wasUsed = useRef(false);
  return (
    <Popover open={isOpen} onOpenChange={(open) => { wasUsed.current = false; setIsOpen(open); }}>
      <WithTip label={label} keys={keys}>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <button type="button" aria-label={label} disabled={disabled} className={cn(base, looks[look], active ? "bg-primary/15 text-primary" : "hover:bg-secondary data-[state=open]:bg-secondary")}>
              <Face icon={icon} label={label} look={look} swatch={swatch} hasMenu />
            </button>
          </PopoverTrigger>
        </TooltipTrigger>
      </WithTip>
      <MenuBody width={width} close={() => { wasUsed.current = true; setIsOpen(false); }} wasUsed={() => wasUsed.current}>{children}</MenuBody>
    </Popover>
  );
}

function MenuBody({ width, close, wasUsed, children }: { width: string; close: () => void; wasUsed: () => boolean; children: ReactNode }) {
  return (
    <PopoverContent
      align="start"
      className={cn("z-[60] max-h-[min(70vh,var(--radix-popover-content-available-height))] overflow-y-auto p-1", width)}
      // After choosing something the cursor belongs in the text, not back on the button.
      onCloseAutoFocus={(e) => wasUsed() && e.preventDefault()}
    >
      <CloseMenu.Provider value={close}>{children}</CloseMenu.Provider>
    </PopoverContent>
  );
}

export function MenuItem({ icon: Icon, label, keys, active, disabled, style, onSelect, children }: {
  icon?: LucideIcon; label: string; keys?: string; active?: boolean; disabled?: boolean; style?: React.CSSProperties; onSelect: () => void; children?: ReactNode;
}) {
  const t = useT();
  const close = useCloseMenu();
  return (
    <button
      type="button"
      disabled={disabled}
      aria-pressed={active}
      onClick={() => { close(); onSelect(); }}
      className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-start text-sm hover:bg-muted focus-visible:bg-muted max-sm:py-2.5 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40"
    >
      {Icon && <Icon className="size-4 shrink-0 text-muted-foreground" />}
      <span className="flex-1" style={style}>{children ?? t(label)}</span>
      {keys && <span className="text-xs text-muted-foreground">{keys}</span>}
      {active && <CheckIcon className="size-4 shrink-0 text-primary" />}
    </button>
  );
}

export function MenuTitle({ children }: { children: string }) {
  return <p className="px-2 pb-1 pt-2 text-xs font-medium text-muted-foreground">{useT()(children)}</p>;
}
export const MenuLine = () => <div className="my-1 h-px bg-border" />;

/** Small squares to choose from: colours, symbols. */
export function MenuGrid({ items, columns = 8, onSelect }: { items: { value: string; label: string; color?: string }[]; columns?: number; onSelect: (value: string) => void }) {
  const t = useT();
  const close = useCloseMenu();
  return (
    <div className="grid gap-1 p-1" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {items.map(({ value, label, color }) => (
        <button
          key={value}
          type="button"
          title={t(label)}
          aria-label={t(label)}
          onClick={() => { close(); onSelect(value); }}
          style={color ? { background: color } : undefined}
          className={cn("flex aspect-square items-center justify-center rounded text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring", color ? "border border-foreground/20 hover:scale-110" : "hover:bg-muted")}
        >
          {!color && value}
        </button>
      ))}
    </div>
  );
}

const named = (colors: Record<string, string>) => Object.entries(colors).map(([label, value]) => ({ label, value, color: value }));

export const TEXT_COLORS = named({
  Black: "#000000", "Dark grey": "#434343", Grey: "#666666", "Light grey": "#999999", Indigo: "#264a87", Blue: "#2563eb", "Sky blue": "#0284c7", Teal: "#0f766e",
  Green: "#15803d", Olive: "#4d7c0f", Marigold: "#d97706", Orange: "#ea580c", Red: "#dc2626", Madder: "#b1392f", Pink: "#db2777", Purple: "#7c3aed",
});
export const HIGHLIGHTS = named({
  Yellow: "#fff176", Green: "#a5d6a7", Turquoise: "#80deea", Pink: "#f8bbd0", Blue: "#90caf9", Orange: "#ffcc80", Purple: "#d1c4e9", Grey: "#d6d6d6",
});
export const TINTS = named({
  "Light grey": "#eceff3", Cloth: "#f8efdf", "Light marigold": "#fde8c4", "Light red": "#f9dcd8", "Light pink": "#fbe0ec", "Light indigo": "#dbe5f6", "Light teal": "#d5efec", "Light green": "#def0dc",
});

export function ColorMenu({ colors, none, onSelect, custom, ...menu }: ControlProps & {
  colors: typeof TEXT_COLORS; none: string; swatch?: string | null; custom?: boolean; onSelect: (color: string | null) => void;
}) {
  const t = useT();
  return (
    <Menu {...menu} width="w-60">
      <MenuItem label={none} onSelect={() => onSelect(null)} />
      <MenuGrid items={colors} onSelect={onSelect} />
      {custom && (
        <label className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted">
          <input type="color" defaultValue="#264a87" className="size-5 cursor-pointer border-0 bg-transparent p-0" ref={(input) => {
              // The browser's own "change", which comes once at the end. React's comes with every movement.
              if (input) input.onchange = () => onSelect(input.value);
            }} />
          {t("More colours")}
        </label>
      )}
    </Menu>
  );
}

/** A number box with arrows, such as "Before: 6 pt". */
export function Measure({ label, unit, value, step, max, onChange }: { label: string; unit: string; value: unknown; step: number; max: number; onChange: (value: number | null) => void }) {
  const t = useT();
  return (
    <label className="flex h-7 items-center gap-1.5 text-xs">
      <span className="min-w-11 text-muted-foreground">{t(label)}</span>
      <input
        type="number"
        min={0}
        max={max}
        step={step}
        value={Number(value) || 0}
        onChange={(e) => onChange(Number(e.target.value) || null)}
        className="h-6 w-14 rounded border border-input bg-background px-1 text-end focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
      />
      <span className="text-muted-foreground">{t(unit)}</span>
    </label>
  );
}

import { ChevronDown, type LucideIcon } from "lucide-react";
import type { ChangeEvent, ComponentProps, ReactNode } from "react";
import { Label } from "@/components/ui/label";

/**
 * "Title (FR)" → "Title" + a FR tag. The parentheses stay in the text for screen readers
 * (sr-only), so the accessible name is still exactly "Title (FR)".
 */
function LabelText({ label }: { label: string }) {
  const match = /^(.*)\s\((FR|EN)\)$/.exec(label);
  if (!match) return <>{label}</>;
  const [, base, lang] = match;
  return (
    <>
      {base}{" "}
      <span className={`rounded px-1.5 py-0.5 text-[0.65rem] font-bold tracking-wider ${lang === "FR" ? "bg-info-soft text-info" : "bg-warning-soft text-warning"}`}>
        <span className="sr-only">(</span>
        {lang}
        <span className="sr-only">)</span>
      </span>
    </>
  );
}

/** Label + control + hint/error, with the ARIA wiring for screen readers. */
export function Field({ name, label, hint, error, children, className = "" }: { name: string; label: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`space-y-2 ${className}`}>
      <Label htmlFor={name} className="font-semibold text-ink">
        <LabelText label={label} />
      </Label>
      {children}
      {error ? (
        <p id={`${name}-error`} className="text-xs font-medium text-destructive">
          {error}
        </p>
      ) : hint ? (
        <p id={`${name}-hint`} className="text-xs leading-relaxed text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Props to spread on an input so it's announced as invalid and linked to its message. */
export function a11y(name: string, error?: string, hint?: string) {
  return {
    id: name,
    name,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${name}-error` : hint ? `${name}-hint` : undefined,
  } as const;
}

/** Form card: sand header strip with a navy icon badge, then the fields. */
export function FormSection({ title, description, icon: Icon, children }: { title: string; description?: string; icon?: LucideIcon; children: ReactNode }) {
  return (
    <section className="admin-card overflow-hidden">
      <div className="flex items-center gap-4 border-b bg-gradient-to-r from-surface-2 to-surface-2/20 px-6 py-4">
        {Icon && (
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-rail text-gold-2 shadow-sm" aria-hidden>
            <Icon className="size-[1.15rem]" />
          </span>
        )}
        <div>
          <h2 className="font-display text-xl leading-tight">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
      </div>
      <div className="space-y-5 p-6">{children}</div>
    </section>
  );
}

export const selectClass =
  "h-10 w-full appearance-none rounded-lg border border-input bg-surface-2/35 pr-9 pl-3 text-sm transition-colors outline-none hover:border-gold/60 focus-visible:border-ring focus-visible:bg-card focus-visible:ring-3 focus-visible:ring-ring/30 aria-invalid:border-destructive";

/** Native <select> (keyboard and mobile pickers for free) with the brand arrow. */
export function SelectField({ className = "", ...props }: ComponentProps<"select">) {
  return (
    <div className={`relative ${className}`}>
      <select {...props} className={selectClass} />
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-accent-ink" aria-hidden />
    </div>
  );
}

/** Checkbox as a selectable card (the whole card is the label, so it's one big tap target). */
export function CheckCard({
  name,
  defaultChecked,
  checked,
  onCheckedChange,
  children,
}: {
  name: string;
  defaultChecked?: boolean;
  /** Controlled mode (with onCheckedChange), e.g. when another field sets a default. */
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  children: ReactNode;
}) {
  const state = checked === undefined ? { defaultChecked } : { checked, onChange: (e: ChangeEvent<HTMLInputElement>) => onCheckedChange?.(e.target.checked) };
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-xl border border-input bg-surface-2/35 px-3.5 py-2.5 text-sm font-medium transition-colors hover:border-gold/60 has-checked:border-primary/40 has-checked:bg-info-soft has-focus-visible:ring-3 has-focus-visible:ring-ring/30">
      <input type="checkbox" name={name} {...state} className="size-4 accent-primary" /> {children}
    </label>
  );
}

/** Unit shown inside the right end of an input ("MAD", "%"). Decorative: the label names the unit. */
export function WithSuffix({ suffix, children }: { suffix: string; children: ReactNode }) {
  return (
    <div className="relative [&_input]:pr-14">
      {children}
      <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded-md bg-secondary px-1.5 py-0.5 text-xs font-semibold text-accent-ink" aria-hidden>
        {suffix}
      </span>
    </div>
  );
}

/** Floating navy save bar (matches the sidebar). */
export function SaveBar({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-3 rounded-2xl bg-gradient-to-r from-rail to-rail-deep px-4 py-3 shadow-[0_20px_40px_-18px_rgb(6_28_43/0.75)]">
      {children}
    </div>
  );
}

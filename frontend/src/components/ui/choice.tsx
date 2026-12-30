import { cn } from "@/lib/utils";

/** Tek seçimli süzgeç düğmeleri: seçili olan dolu, sayısı yanında. */
export function Choices<T extends string>({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: { value: T; label: string; count?: number }[];
  className?: string;
}) {
  return (
    <div role="group" aria-label={label} className={cn("flex flex-wrap gap-1", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex min-h-7 items-center gap-1.5 rounded-md border px-2 font-display text-[0.8125rem] font-medium transition-colors",
              on ? "border-primary bg-primary text-primary-foreground" : "border-line text-text-secondary hover:border-line-strong hover:text-foreground"
            )}
          >
            {o.label}
            {o.count != null && <span className={cn("font-normal tabular-nums", on ? "opacity-75" : "text-text-tertiary")}>{o.count.toLocaleString("tr-TR")}</span>}
          </button>
        );
      })}
    </div>
  );
}

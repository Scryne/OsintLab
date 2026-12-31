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
              "inline-flex min-h-9 items-center gap-1.5 rounded-md border px-3 text-base font-medium transition-colors",
              on ? "border-transparent bg-[#ffffff24] text-foreground shadow-[inset_0_1px_0_#ffffff24]" : "border-transparent text-text-secondary hover:bg-[#ffffff0d] hover:text-foreground"
            )}
          >
            {o.label}
            {o.count != null && <span className={cn("font-normal tabular-nums", on ? "text-text-secondary" : "text-text-tertiary")}>{o.count.toLocaleString("tr-TR")}</span>}
          </button>
        );
      })}
    </div>
  );
}

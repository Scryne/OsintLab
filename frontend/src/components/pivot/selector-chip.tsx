import Link from "next/link";
import { cn } from "@/lib/utils";
import { KIND_LABELS, selectorHref, type SelectorKind } from "@/lib/types-pivot";

/** Seçici: türü yazıyla, değeri mono. Tür renkle ayrılmaz, renk güven ve önceliğindir. */
export function SelectorChip({
  id,
  kind,
  value,
  link = true,
  ignored,
  className,
}: {
  id: string;
  kind: SelectorKind;
  value: string;
  link?: boolean;
  ignored?: boolean;
  className?: string;
}) {
  const body = (
    <>
      <span className="shrink-0 font-display text-xs font-medium text-text-tertiary">{KIND_LABELS[kind] ?? kind}</span>
      <span className={cn("min-w-0 truncate font-mono text-xs text-foreground", ignored && "text-text-tertiary line-through")}>{value}</span>
    </>
  );
  const cls = cn("inline-flex min-h-7 max-w-full min-w-0 items-center gap-2 rounded-md border border-line px-2", link && "transition-colors hover:border-line-strong hover:bg-line/50", className);
  const title = ignored ? `${value} (çıkarılmış)` : value;
  return link ? (
    <Link href={selectorHref(id)} className={cls} title={title}>
      {body}
    </Link>
  ) : (
    <span className={cls} title={title}>
      {body}
    </span>
  );
}

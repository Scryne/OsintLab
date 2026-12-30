"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { useDocumentTitle } from "@/components/layout/document-title";
import { cn } from "@/lib/utils";

/** Sayfa başlığı. `title` sayfanın adını değil durumunu söyler ("12 aday karar bekliyor"); sayfanın
 * adı üstteki sekmede zaten yazar. `record` bir kaydın adıysa sekme başlığına da geçer. */
export function PageHeader({
  title,
  lead,
  back,
  record,
  actions,
  className,
}: {
  title: React.ReactNode;
  lead?: React.ReactNode;
  back?: { href: string; label: string };
  record?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  useDocumentTitle(record);
  return (
    <header className={cn("flex flex-wrap items-end justify-between gap-x-8 gap-y-4", className)}>
      <div className="min-w-0 max-w-3xl">
        {back && (
          <Link href={back.href} className="mb-2 -ml-1 inline-flex items-center gap-0.5 text-[0.8125rem] text-text-secondary hover:text-foreground">
            <ChevronLeft aria-hidden className="size-4" />
            {back.label}
          </Link>
        )}
        <h1 className="font-display text-[1.75rem] leading-[1.15] font-medium text-balance break-words text-foreground">{title}</h1>
        {lead && <p className="mt-2 max-w-2xl leading-relaxed text-pretty text-text-secondary">{lead}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** Akış sayfası: içerik uzar, sayfa kayar. */
export function Page({ children, className, narrow = false }: { children: React.ReactNode; className?: string; narrow?: boolean }) {
  return (
    <div className={cn("flex w-full flex-col gap-8 px-4 py-6 md:px-8 md:py-7", narrow ? "max-w-5xl" : "max-w-[100rem]", className)}>
      {children}
    </div>
  );
}

export function Section({
  title,
  count,
  hint,
  aside,
  children,
  className,
  id,
}: {
  title: string;
  count?: number | null;
  hint?: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} aria-label={title} className={cn("min-w-0 scroll-mt-16", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line pb-2">
        <h2 className="section-title">
          {title}
          {count != null && <span className="ml-2 font-normal text-text-tertiary tabular-nums">{count.toLocaleString("tr-TR")}</span>}
        </h2>
        {aside && <div className="flex flex-wrap items-center gap-2">{aside}</div>}
      </div>
      {hint && <p className="mt-2 max-w-2xl text-[0.8125rem] leading-relaxed text-pretty text-text-secondary">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** Künye: kutusuz etiket–değer şeridi. */
export function Facts({ items, className }: { items: { label: string; value: React.ReactNode }[]; className?: string }) {
  return (
    <dl className={cn("flex flex-wrap gap-x-8 gap-y-3", className)}>
      {items.map((f) => (
        <div key={f.label} className="min-w-0">
          <dt className="field-label">{f.label}</dt>
          <dd className="mt-1 text-sm break-words text-foreground tabular-nums">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Dikey künye: dar yan sütunda. */
export function FactList({ items, className }: { items: { label: string; value: React.ReactNode }[]; className?: string }) {
  return (
    <dl className={cn("divide-y divide-line", className)}>
      {items.map((f) => (
        <div key={f.label} className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 py-2">
          <dt className="field-label pt-0.5">{f.label}</dt>
          <dd className="text-sm break-words text-foreground tabular-nums">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Ana sütun + dar yan sütun (kayıt sayfaları). */
export function Columns({ main, side }: { main: React.ReactNode; side: React.ReactNode }) {
  return (
    <div className="grid gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="flex min-w-0 flex-col gap-10">{main}</div>
      <aside className="flex min-w-0 flex-col gap-10">{side}</aside>
    </div>
  );
}

/** Güvenilmeyen, toplanmış metin (Q22): her zaman çukur zeminde ve etiketli. */
export function RawText({ children, label = "Toplanan metin", className }: { children: React.ReactNode; label?: string; className?: string }) {
  return (
    <figure className={cn("untrusted rounded-md border border-line", className)}>
      <figcaption className="border-b border-line px-3 py-1.5 font-display text-xs font-medium text-text-tertiary">{label}</figcaption>
      <div className="px-3 py-3 leading-relaxed break-words whitespace-pre-wrap">{children}</div>
    </figure>
  );
}

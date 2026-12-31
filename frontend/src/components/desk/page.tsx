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
          <Link href={back.href} className="mb-2 -ml-1 inline-flex items-center gap-0.5 text-sm text-text-secondary hover:text-foreground">
            <ChevronLeft aria-hidden className="size-4" />
            {back.label}
          </Link>
        )}
        <h1 className="text-2xl leading-[1.15] font-medium text-balance wrap-anywhere text-foreground md:text-[2rem]">{title}</h1>
        {lead && <div className="mt-2.5 max-w-4xl leading-relaxed wrap-anywhere text-pretty text-text-secondary">{lead}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/** Akış sayfası: içerik uzar, sayfa kayar. */
export function Page({ children, className, narrow = false }: { children: React.ReactNode; className?: string; narrow?: boolean }) {
  return (
    <div className={cn("flex w-full flex-col gap-7 px-4 pt-5 pb-12 md:px-8 md:pt-6", narrow ? "max-w-5xl" : "max-w-[100rem]", className)}>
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
  flat = false,
}: {
  title: string;
  count?: number | null;
  hint?: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  id?: string;
  /** Zeminde durur, kart olmaz: zaten bir kartın içindeyse ya da içeriği kendi yüzeyini taşıyorsa. */
  flat?: boolean;
}) {
  return (
    <section id={id} aria-label={title} className={cn("min-w-0 scroll-mt-20", !flat && "panel p-4 sm:p-6", className)}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 className="section-title">
          {title}
          {count != null && <span className="ml-2 font-normal text-text-tertiary tabular-nums">{count.toLocaleString("tr-TR")}</span>}
        </h2>
        {aside && <div className="flex flex-wrap items-center gap-2">{aside}</div>}
      </div>
      {hint && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-pretty text-text-secondary">{hint}</p>}
      <div className="mt-4">{children}</div>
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
          <dd className="mt-1 text-base wrap-anywhere text-foreground tabular-nums">{f.value}</dd>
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
          <dd className="text-base wrap-anywhere text-foreground tabular-nums">{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Ana sütun + dar yan sütun (kayıt sayfaları). */
export function Columns({ main, side }: { main: React.ReactNode; side: React.ReactNode }) {
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="flex min-w-0 flex-col gap-5">{main}</div>
      <aside aria-label="Kayıt bilgileri" className="flex min-w-0 flex-col gap-5">{side}</aside>
    </div>
  );
}

/** Güvenilmeyen, toplanmış metin (Q22): her zaman çukur zeminde ve etiketli. */
export function RawText({ children, label = "Toplanan metin", className }: { children: React.ReactNode; label?: string; className?: string }) {
  return (
    <figure className={cn("untrusted rounded-lg", className)}>
      <figcaption className="px-4 pt-3 text-sm font-medium text-text-tertiary">{label}</figcaption>
      <div className="px-4 pt-1.5 pb-4 leading-relaxed wrap-anywhere whitespace-pre-wrap">{children}</div>
    </figure>
  );
}

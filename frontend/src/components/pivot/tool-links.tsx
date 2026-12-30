"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import type { ToolLink } from "@/lib/types-pivot";
import { Button } from "@/components/ui/button";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";

export const COST: Record<ToolLink["cost"], string> = { free: "ücretsiz", freemium: "kısmen ücretsiz", paid: "ücretli" };

/** Dış araç bağlantıları. OsintLab bu servislere istek atmaz; bağlantı analistin tarayıcısında açılır. */
export function ToolLinks({ kind, value }: { kind: string; value: string }) {
  const { data, error, loading, reload } = useApi(() => api.tools.links(kind, value), [kind, value]);
  const groups = useMemo(() => {
    const out = new Map<string, ToolLink[]>();
    for (const link of data ?? []) out.set(link.category_label, [...(out.get(link.category_label) ?? []), link]);
    return [...out];
  }, [data]);

  if (loading && !data) return <SkeletonRows count={3} />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!groups.length) return <EmptyState title="Bu tür için hazır bağlantı yok" description="Araçlar sayfasından elle arayabilirsin." />;

  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-2xl text-[0.8125rem] leading-relaxed text-pretty text-text-secondary">
        Bağlantılar tarayıcında açılır, OsintLab bu servislere istek atmaz. Giriş yapılmış bir tarayıcıda aramak, aramayı o hesapla ilişkilendirir.
      </p>
      {groups.map(([label, links]) => (
        <section key={label} aria-label={label} className="grid gap-x-6 gap-y-1 sm:grid-cols-[9rem_minmax(0,1fr)]">
          <h4 className="field-label pt-1.5">{label}</h4>
          <ul className="grid gap-x-8 lg:grid-cols-2">
            {links.map((l) => (
              <li key={l.tool_id} className="border-b border-line">
                <a href={l.url} target="_blank" rel="noopener noreferrer nofollow" className="group flex items-start justify-between gap-3 py-2">
                  <span className="min-w-0">
                    <span className="group-hover:underline group-hover:underline-offset-3">{l.name}</span>
                    <span className="block text-[0.8125rem] text-text-tertiary">{[COST[l.cost], l.account && "hesap gerekir", l.note].filter(Boolean).join(", ")}</span>
                  </span>
                  <ArrowUpRight aria-hidden className="mt-0.5 size-4 shrink-0 text-text-tertiary group-hover:text-foreground" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function DorkList({ kind, value }: { kind: string; value: string }) {
  const toast = useToast();
  const { data, error, loading, reload } = useApi(() => api.tools.dorks(kind, value), [kind, value]);
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(q: string) {
    try {
      await navigator.clipboard.writeText(q);
      setCopied(q);
      setTimeout(() => setCopied((c) => (c === q ? null : c)), 1500);
    } catch {
      toast("Panoya yazılamadı. Sorguyu seçip elle kopyalayabilirsin.", "error");
    }
  }

  if (loading && !data) return <SkeletonRows count={2} />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data?.length) return <EmptyState title="Bu tür için hazır sorgu yok" />;
  return (
    <ul className="divide-y divide-line">
      {data.map((d) => (
        <li key={d.query} className="py-3 first:pt-0">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <span>{d.label}</span>
            <span className="flex flex-wrap gap-1">
              {d.engines.map((e) => (
                <Button key={e.id} size="xs" variant="outline" nativeButton={false} render={<a href={e.url} target="_blank" rel="noopener noreferrer nofollow" />}>
                  {e.name}
                </Button>
              ))}
            </span>
          </div>
          <div className="mt-1.5 flex items-start gap-2">
            <code className="min-w-0 flex-1 pt-1 font-mono text-xs break-all text-text-secondary">{d.query}</code>
            <Button size="icon-xs" variant="ghost" onClick={() => copy(d.query)} aria-label={copied === d.query ? "Kopyalandı" : `Sorguyu kopyala: ${d.label}`}>
              {copied === d.query ? <Check aria-hidden /> : <Copy aria-hidden />}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  );
}

"use client";

import Link from "next/link";
import { useRef } from "react";
import { Akis, type Kol } from "@/components/havza/akis";
import { Skeleton } from "@/components/ui/skeleton";
import { fmtInt } from "@/lib/format";
import type { QueueStats } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Yatağın boyu: toplanan gözlemlerin tamamı. Kolların kalınlığı bunun payıdır, toplamları yatağa eşittir. */
const BOY = 128;

/** Toplanan gözlem üç yere gider: iddiaya dönüşür, bekler ya da elenir. Üçünün toplamı baştaki sayıdır;
 * varlık ve soruşturma bu akıştan süzülmediği için burada durmaz. */
export function Suzulme({ stats, sources, error }: { stats?: QueueStats; sources?: number; error: Error | null }) {
  const root = useRef<HTMLDivElement>(null);
  const total = stats?.total ?? 0;
  const uclar = [
    { key: "claimed", n: stats?.evaluated, label: "iddiaya dönüştü", note: total ? `yüzde ${fmtInt(Math.round(((stats?.evaluated ?? 0) / total) * 100))}` : null, href: "/observations?durum=claimed" },
    { key: "pending", n: stats?.pending, label: "karar bekliyor", note: stats && `${fmtInt(stats.stories)} ayrı haber`, href: "/observations/queue" },
    { key: "dismissed", n: stats?.dismissed, label: "elendi", note: "silinmez, geri alınır", href: "/observations?durum=dismissed" },
  ];
  const pay = (n = 0) => (total ? (n / total) * BOY : 0);
  let at = -BOY / 2;
  const kollar: Kol[] = uclar.flatMap((u) => {
    const w = pay(u.n);
    const dy = at + w / 2;
    at += w;
    return u.n ? [{ from: "toplanan", to: `uc/${u.key}`, color: "var(--yatak)", w, wTo: w, dy }] : [];
  });
  return (
    <div ref={root} className="relative grid grid-cols-[auto_0.75rem_minmax(0,1fr)] items-center">
      <Link href="/observations" className="group z-10 pr-4 sm:pr-6">
        {stats || error ? <span className="block text-4xl leading-none font-medium tabular-nums sm:text-6xl">{fmtInt(stats?.total)}</span> : <Skeleton className="h-14 w-24" />}
        <span className="mt-2 block font-medium group-hover:underline group-hover:underline-offset-3">gözlem toplandı</span>
        <span className="block min-h-5 text-sm text-text-tertiary tabular-nums">{error ? "alınamadı" : sources != null && `${fmtInt(sources)} kaynak`}</span>
      </Link>
      <span aria-hidden data-kol="toplanan" className="block w-3 rounded-l-sm bg-yatak opacity-92" style={{ height: BOY }} />
      <ul className="ml-14 flex flex-col gap-4 sm:ml-28 xl:ml-40">
        {uclar.map((u) => (
          <li key={u.key} className="flex min-h-14 items-center">
            <span aria-hidden data-kol={`uc/${u.key}`} className={cn("block w-2 shrink-0 rounded-r-sm opacity-92", u.n ? "bg-yatak" : "bg-line-strong")} style={{ height: Math.max(3, pay(u.n)) }} />
            <Link href={u.href} className="group flex min-w-0 flex-wrap items-center gap-x-3 pl-4">
              {stats || error ? <span className="text-3xl leading-none font-medium tabular-nums sm:text-4xl">{fmtInt(u.n)}</span> : <Skeleton className="h-9 w-14" />}
              <span>
                <span className="block font-medium group-hover:underline group-hover:underline-offset-3">{u.label}</span>
                <span className="block text-sm text-text-tertiary tabular-nums">{u.note}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <Akis kap={root} kollar={kollar} />
    </div>
  );
}

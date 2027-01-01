"use client";

import Link from "next/link";
import { Skeleton } from "@/components/ui/skeleton";
import { fmtInt } from "@/lib/format";
import type { QueueStats } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Toplanan gözlem üç yere gider: iddiaya dönüşür, bekler ya da elenir. Üçünün toplamı baştaki sayıdır;
 * varlık ve soruşturma bu toplama girmediği için burada durmaz. */
export function Suzulme({ stats, error }: { stats?: QueueStats; error: Error | null }) {
  const total = stats?.total ?? 0;
  const pct = (n = 0) => (total ? `yüzde ${fmtInt(Math.round((n / total) * 100))}` : "");
  const uclar = [
    { key: "claimed", n: stats?.evaluated, label: "İddiaya dönüştü", note: pct(stats?.evaluated), href: "/observations?durum=claimed", fill: "bg-(image:--gumus)", dot: "bg-kaynak" },
    { key: "pending", n: stats?.pending, label: "Karar bekliyor", note: stats && `${fmtInt(stats.stories)} ayrı haber`, href: "/observations/queue", fill: "bg-linear-to-b from-[#8b8fa18c] to-[#8b8fa138] shadow-[inset_0_2px_0_#e4e5eca6]", dot: "bg-belge" },
    { key: "dismissed", n: stats?.dismissed, label: "Elendi", note: "silinmez, geri alınır", href: "/observations?durum=dismissed", fill: "bg-[#ffffff17]", dot: "bg-[#ffffff38]" },
  ];
  return (
    <>
      <div aria-hidden className="mt-5 flex h-14 gap-1.5">
        {total ? uclar.map((u) => (u.n ? <span key={u.key} className={cn("min-w-1 basis-0 rounded-md", u.fill)} style={{ flexGrow: u.n }} /> : null)) : <span className="flex-1 rounded-md bg-[#ffffff0d]" />}
      </div>
      <ul className="mt-4 grid grid-cols-3 gap-4">
        {uclar.map((u) => (
          <li key={u.key}>
            <Link href={u.href} className="group block">
              <span className="flex items-baseline gap-2 leading-snug group-hover:underline group-hover:underline-offset-4">
                <span aria-hidden className={cn("size-2 shrink-0 rounded-[3px]", u.dot)} />
                {u.label}
              </span>
              {stats || error ? <span className="rakam mt-1 block text-[1.75rem]">{fmtInt(u.n)}</span> : <Skeleton className="mt-1.5 h-7 w-14" />}
              <span className="block min-h-5 text-sm text-text-tertiary">{error ? "alınamadı" : u.note}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

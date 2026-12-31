"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { api } from "@/lib/api";
import { firstLine, fmtInt, fmtRelative, matches } from "@/lib/format";
import { entityTypeLabel, statusLabel } from "@/lib/labels";
import { useApi } from "@/lib/use-api";
import { Page, PageHeader, Section } from "@/components/desk/page";
import { SignalMeter } from "@/components/desk/signal";
import { ExploitedPanel } from "@/components/pivot/exploited-panel";
import { ClaimLine, ConfidenceDistribution, SUPPORTED_THRESHOLD } from "@/components/provenance/confidence";
import { PriorityBadge } from "@/components/provenance/priority";
import { Input } from "@/components/ui/input";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";

export default function DeskPage() {
  const queue = useApi(() => api.observations.queue({ view: "shortlist", limit: 6 }), []);
  const claims = useApi(() => api.claims.list(), []);
  const investigations = useApi(() => api.investigations.list(), []);
  const inbox = useApi(() => api.inbox.list({ min_priority: "MEDIUM", status: "NEW" }), []);
  const entities = useApi(() => api.entities.list(), []);
  const events = useApi(() => api.events.list(), []);
  const sources = useApi(() => api.sources.list(), []);

  // Yerine yenisi geçmiş iddia güncel bilgi sayılmaz.
  const live = useMemo(() => (claims.data ?? []).filter((c) => !c.valid_to && !c.superseded_by_claim_id), [claims.data]);
  const supported = live.filter((c) => c.confidence >= SUPPORTED_THRESHOLD && c.knowledge_state !== "CONTRADICTED").length;
  const contradicted = live.filter((c) => c.knowledge_state === "CONTRADICTED").length;
  const recent = useMemo(() => [...(claims.data ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 7), [claims.data]);
  const urgent = useMemo(() => [...(inbox.data ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5), [inbox.data]);
  const stats = queue.data?.stats;
  const openCases = investigations.data?.filter((i) => ["OPEN", "ACTIVE", "PAUSED"].includes(i.status)).length;

  const parts = [
    stats && stats.shortlist > 0 && `Bugün bakmaya değer ${fmtInt(stats.shortlist)} haber`,
    inbox.data && inbox.data.length > 0 && `${fmtInt(inbox.data.length)} öncelikli bildirim`,
  ].filter(Boolean);
  const title = !stats || !inbox.data ? "Masa" : parts.length ? parts.join(", ") : "Bugün bekleyen bir karar yok";

  return (
    <Page>
      <div className="grid items-end gap-x-12 gap-y-5 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <PageHeader title={title} />
        <RecordSearch entities={entities.data ?? []} events={events.data ?? []} />
      </div>

      <nav aria-label="Zincirin durumu">
        <Yatak values={[stats?.total, stats?.pending, claims.data ? live.length : undefined, entities.data?.length, openCases]} />
        <ol className="mt-3 grid grid-cols-2 gap-y-5 sm:grid-cols-3 lg:grid-cols-5">
          <Station href="/observations" value={stats?.total} label="gözlem toplandı" note={sources.data && `${fmtInt(sources.data.length)} kaynaktan`} error={queue.error} />
          <Station href="/observations/queue" value={stats?.pending} label="kuyrukta bekliyor" note={stats && `${fmtInt(stats.stories)} haber`} error={queue.error} />
          <Station href="/corroboration" value={claims.data ? live.length : undefined} label="geçerli iddia" note={claims.data && (contradicted ? `${fmtInt(contradicted)} çelişkili` : "çelişki yok")} error={claims.error} />
          <Station href="/entities" value={entities.data?.length} label="varlık" note={events.data && `${fmtInt(events.data.length)} olay`} error={entities.error} />
          <Station href="/investigations" value={openCases} label="açık soruşturma" note={investigations.data && `toplam ${fmtInt(investigations.data.length)}`} error={investigations.error} />
        </ol>
      </nav>

      <Section
        title="İddialar ne kadar dolu?"
        hint={
          claims.data &&
          live.length > 0 &&
          (supported === 0
            ? "Hiçbir iddia 0,45 eşiğini geçmedi. Tek kaynak en çok 0,40 verir; yükselmesi için ikinci bir bağımsız kaynak ya da kanıt gerekir."
            : `${fmtInt(live.length)} iddianın ${fmtInt(supported)} tanesi 0,45 eşiğinin üstünde. Her sütun bir iddia: ne kadar aşağı inerse o kadar güçlü. Yalnız mavi olanların ikinci bir kaynağa ihtiyacı var.`)
        }
        aside={
          <Link href="/corroboration" className="link text-sm text-text-secondary">
            Doğrulama adayları
          </Link>
        }
      >
        {claims.error ? (
          <ErrorState error={claims.error} onRetry={claims.reload} />
        ) : !claims.data ? (
          <Skeleton className="h-28 w-full" />
        ) : live.length ? (
          <ConfidenceDistribution claims={live.map((c) => ({ ...c, label: firstLine(c.text) }))} height={100} className="pt-2" />
        ) : (
          <EmptyState title="Henüz iddia yok" description="Kuyruktaki bir gözlemi terfi ettirdiğinde iddia burada yerini alır." />
        )}
      </Section>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Section
          title="Kısa liste"
          count={stats?.shortlist}
          aside={
            <Link href="/observations/queue" className="link text-sm text-text-secondary">
              Tartmaya başla
            </Link>
          }
        >
          {queue.loading && !queue.data && <SkeletonRows count={5} />}
          {queue.error && <ErrorState error={queue.error} onRetry={queue.reload} />}
          {queue.data?.items.length === 0 && <EmptyState title="Kısa liste boş" description="Eşiğin üstünde bekleyen haber yok." />}
          <ul className="-mt-3 divide-y divide-line">
            {queue.data?.items.map((i) => (
              <li key={i.id} className="flex items-start gap-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 leading-snug text-pretty break-words">{firstLine(i.raw_content)}</p>
                  <p className="mt-1 text-sm text-text-tertiary">
                    {i.story_hosts.length > 1 ? `${i.story_hosts.length} site` : (i.host ?? "elle girildi")}, {fmtRelative(i.observed_at ?? i.created_at)}
                  </p>
                </div>
                <SignalMeter score={i.signal_total} threshold={queue.data?.high_signal_threshold ?? 0.4} className="mt-1" />
              </li>
            ))}
          </ul>
        </Section>

        <Section
          title="Öncelikli istihbarat"
          count={inbox.data?.length}
          aside={
            <Link href="/inbox" className="link text-sm text-text-secondary">
              Gelen Kutusu
            </Link>
          }
        >
          {inbox.loading && !inbox.data && <SkeletonRows count={4} />}
          {inbox.error && <ErrorState error={inbox.error} onRetry={inbox.reload} />}
          {inbox.data && urgent.length === 0 && (
            <EmptyState title="Bekleyen acil bir şey yok" description="Orta ve üstü öncelikli bir değişiklik olduğunda burada görünür." />
          )}
          <ul className="-mt-3 divide-y divide-line">
            {urgent.map((item) => (
              <li key={item.id} className="flex items-start gap-5 py-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/inbox?id=${encodeURIComponent(item.id)}`} className="line-clamp-2 leading-snug text-pretty break-words hover:underline hover:decoration-line-strong hover:underline-offset-3">
                    {firstLine(item.title)}
                  </Link>
                  <p className="mt-1 text-sm text-text-tertiary">
                    {statusLabel("inboxItem", item.item_type)}, {fmtRelative(item.created_at)}
                  </p>
                </div>
                <PriorityBadge priority={item.priority} />
              </li>
            ))}
          </ul>
        </Section>
      </div>

      <ExploitedPanel />

      <Section title="Son değişiklikler">
        {claims.loading && !claims.data && <SkeletonRows count={5} />}
        {claims.data && recent.length === 0 && <EmptyState title="Henüz değişiklik yok" description="Eklenen her iddia burada görünür." />}
        <ul className="-mt-3 divide-y divide-line">
          {recent.map((c) => (
            <li key={c.id}>
              <ClaimLine
                id={c.id}
                text={firstLine(c.text)}
                state={c.knowledge_state}
                confidence={c.confidence}
                superseded={Boolean(c.superseded_by_claim_id)}
                meta={fmtRelative(c.created_at)}
              />
            </li>
          ))}
        </ul>
      </Section>
    </Page>
  );
}

/** Zincirin bir durağı. Duraklar tek yatakta akar; yatağın kalınlığı durağın sayısıyla orantılıdır, bu
 * yüzden toplanandan soruşturmaya nasıl süzüldüğü görülür. */
function Station({ href, value, label, note, error }: { href: string; value?: number; label: string; note?: React.ReactNode; error: Error | null }) {
  return (
    <li className="relative">
      <Link href={href} className="group block pr-4 pb-1">
        {value === undefined && !error ? <Skeleton className="h-11 w-20" /> : <span className="block text-[2.75rem] leading-none font-medium tabular-nums sm:text-5xl">{fmtInt(value)}</span>}
        <span className="mt-2 block font-medium group-hover:underline group-hover:decoration-line-strong group-hover:underline-offset-3">{label}</span>
        <span className="block min-h-5 text-sm text-text-tertiary tabular-nums">{error ? "alınamadı" : note}</span>
      </Link>
    </li>
  );
}

/** Duraklar arasındaki yatak: sayılar küçüldükçe daralır. Süs değil, süzülme oranı. */
function Yatak({ values }: { values: (number | undefined)[] }) {
  if (values.some((v) => v === undefined)) return <div aria-hidden className="h-9 max-lg:hidden" />;
  const v = values as number[];
  const max = Math.max(1, ...v);
  const h = v.map((n) => Math.max(3, (n / max) * 32));
  const step = 1000 / v.length;
  const edge = (sign: number) => h.map((x, i) => [i * step, 18 + (sign * x) / 2] as const);
  const curve = (pts: readonly (readonly [number, number])[]) =>
    pts.slice(1).map(([x, y], i) => {
      const [px, py] = pts[i];
      const m = (px + x) / 2;
      return `C${m} ${py} ${m} ${y} ${x} ${y}`;
    });
  const top = edge(-1);
  const bottom = [...edge(1)].reverse();
  const last = top[top.length - 1];
  return (
    <svg aria-hidden viewBox="0 0 1000 36" preserveAspectRatio="none" className="h-9 w-full max-lg:hidden">
      <path d={`M0 ${top[0][1]} ${curve(top).join(" ")} H1000 V${bottom[0][1]} H${last[0]} ${curve(bottom).join(" ")}Z`} fill="var(--kaynak)" />
    </svg>
  );
}

function RecordSearch({ entities, events }: { entities: { id: string; name: string; entity_type: string; aliases: string[] }[]; events: { id: string; title: string }[] }) {
  const [query, setQuery] = useState("");
  const q = query.trim();
  const hits = q
    ? [
        ...entities.filter((e) => matches(q, e.name, ...e.aliases)).slice(0, 6).map((e) => ({ key: e.id, href: `/entities/${e.id}`, title: e.name, kind: entityTypeLabel(e.entity_type) })),
        ...events.filter((e) => matches(q, e.title)).slice(0, 6).map((e) => ({ key: e.id, href: `/events/${e.id}`, title: e.title, kind: "Olay" })),
      ]
    : [];
  return (
    <div role="search" className="relative">
      <label htmlFor="masa-arama" className="field-label mb-1.5 block">
        Varlık ya da olay ara
      </label>
      <Search aria-hidden className="pointer-events-none absolute bottom-3 left-3 size-4 text-text-tertiary" />
      <Input
        id="masa-arama"
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && setQuery("")}
        placeholder="Kişi, kurum, konum, olay"
        className="pl-9.5"
      />
      <p aria-live="polite" className="sr-only">
        {q && `${hits.length} sonuç bulundu`}
      </p>
      {q && (
        <ul className="absolute inset-x-0 top-full z-10 mt-1 max-h-80 overflow-y-auto rounded-xl bg-popover p-1.5 inset-ring inset-ring-[#ffffff1a] shadow-xl shadow-black/50">
          {hits.length === 0 && <li className="px-2.5 py-2 text-text-secondary">Eşleşen varlık ya da olay yok.</li>}
          {hits.map((h) => (
            <li key={h.key}>
              <Link href={h.href} className="flex items-baseline justify-between gap-3 rounded-md px-2.5 py-2 hover:bg-[#ffffff14] focus-visible:-outline-offset-2">
                <span className="min-w-0 break-words">{h.title}</span>
                <span className="shrink-0 text-sm text-text-tertiary">{h.kind}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

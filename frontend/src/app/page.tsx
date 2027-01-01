"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Briefcase, Eye, ListChecks, ShieldCheck, type LucideIcon } from "lucide-react";
import { api } from "@/lib/api";
import { useBasis } from "@/lib/basis";
import { bildirim } from "@/lib/bildirim";
import { firstLine, fmtInt, fmtRelative, fmtScore } from "@/lib/format";
import type { Claim, ClaimBasis, QueueItem } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { Page, PageHeader, Section } from "@/components/desk/page";
import { SignalMeter } from "@/components/desk/signal";
import { Suzulme } from "@/components/desk/suzulme";
import { NewObservation } from "@/components/forms/new-observation-dialog";
import { ExploitedPanel } from "@/components/pivot/exploited-panel";
import { ConfidenceDistribution, Puan, SUPPORTED_THRESHOLD } from "@/components/provenance/confidence";
import { PriorityBadge } from "@/components/provenance/priority";
import { Button } from "@/components/ui/button";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { cn } from "@/lib/utils";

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
  const recent = useMemo(() => [...(claims.data ?? [])].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 8), [claims.data]);
  const basis = useBasis(recent);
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
      <PageHeader title={title} actions={<NewObservation variant="outline" onCreated={queue.reload} />} />

      <nav aria-label="Elindeki kayıtlar" className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        <Sayi href="/observations" icon={Eye} label="Toplanan gözlem" value={stats?.total} note={sources.data && `${fmtInt(sources.data.length)} kaynaktan`} error={queue.error} />
        <Sayi href="/observations/queue" icon={ListChecks} label="Karar bekleyen" value={stats?.pending} note={stats && `${fmtInt(stats.stories)} ayrı haber`} error={queue.error} />
        <Sayi href="/corroboration" icon={ShieldCheck} label="Geçerli iddia" value={claims.data ? live.length : undefined} note={claims.data && (contradicted ? `${fmtInt(contradicted)} tanesi çelişkili` : "çelişki yok")} error={claims.error} />
        <Sayi
          href="/investigations"
          icon={Briefcase}
          label="Açık soruşturma"
          value={openCases}
          note={entities.data && events.data && `toplam ${fmtInt(investigations.data?.length)}; ${fmtInt(entities.data.length)} varlık, ${fmtInt(events.data.length)} olay`}
          error={investigations.error}
        />
      </nav>

      <div className="grid gap-3.5 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Siradaki items={queue.data?.items} error={queue.error} onRetry={queue.reload} />
        <section aria-label="Gözlemler nereye gitti" className="panel min-w-0 p-5">
          <h2 className="section-title">Gözlemler nereye gitti</h2>
          <Suzulme stats={stats} error={queue.error} />
        </section>
      </div>

      {claims.error ? (
        <ErrorState error={claims.error} onRetry={claims.reload} />
      ) : !claims.data ? (
        <Skeleton className="h-96 w-full rounded-2xl" />
      ) : live.length ? (
        <ConfidenceDistribution
          yan
          claims={live}
          height={224}
          baslik={
            <>
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                <h2 className="section-title">İddialar ne kadar güvenilir</h2>
                <Link href="/corroboration" className="link text-sm text-text-secondary">
                  Doğrulama adayları
                </Link>
              </div>
              <p className="mt-1.5 mb-9 max-w-2xl text-sm leading-relaxed text-pretty text-text-secondary">
                {supported === 0
                  ? "Hiçbir iddia 0,45 eşiğini geçmedi. Tek kaynak en çok 0,40 verir; yükselmesi için ikinci bir bağımsız kaynak ya da kanıt gerekir."
                  : `${fmtInt(live.length)} iddianın ${fmtInt(supported)} tanesi 0,45 eşiğinin üstünde. Tek kaynak en çok 0,40 verir; gerisi ikinci kaynak ve kanıtla gelir.`}
              </p>
            </>
          }
        />
      ) : (
        <Section title="İddialar ne kadar güvenilir">
          <EmptyState title="Henüz iddia yok" description="Kuyruktaki bir gözlemi terfi ettirdiğinde iddia burada yerini alır." />
        </Section>
      )}

      <div className="grid gap-3.5 xl:grid-cols-2">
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
          <ul className="-mt-2 divide-y divide-line">
            {queue.data?.items.map((i) => (
              <li key={i.id} className="flex items-center gap-5 py-3">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 leading-snug text-pretty wrap-anywhere">{firstLine(i.raw_content)}</p>
                  <p className="mt-1 text-sm text-text-tertiary">
                    {i.story_hosts.length > 1 ? `${i.story_hosts.length} site` : (i.host ?? "elle girildi")}, {fmtRelative(i.observed_at ?? i.created_at)}
                  </p>
                </div>
                <SignalMeter score={i.signal_total} threshold={queue.data?.high_signal_threshold ?? 0.4} max={queue.data?.items[0]?.signal_total} />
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
          <ul className="-mt-2 divide-y divide-line">
            {urgent.map((item) => {
              const { konu, ne } = bildirim(item, claims.data);
              return (
              <li key={item.id} className="flex items-center gap-5 py-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/inbox?id=${encodeURIComponent(item.id)}`} className="line-clamp-2 leading-snug text-pretty wrap-anywhere hover:underline hover:decoration-line-strong hover:underline-offset-3">
                    {konu}
                  </Link>
                  <p className="mt-1 text-sm text-text-tertiary">
                    {ne}, {fmtRelative(item.created_at)}
                  </p>
                </div>
                <PriorityBadge priority={item.priority} />
              </li>
              );
            })}
          </ul>
        </Section>
      </div>

      <ExploitedPanel />

      <Section title="Son değişiklikler" hint="Son eklenen iddialar ve puanlarını taşıyan dayanak.">
        {claims.loading && !claims.data && <SkeletonRows count={5} />}
        {claims.data && recent.length === 0 && <EmptyState title="Henüz değişiklik yok" description="Eklenen her iddia burada görünür." />}
        <ul className="-mt-2 grid gap-x-10 lg:grid-cols-2">
          {recent.map((c) => (
            <Degisiklik key={c.id} claim={c} old={claims.data?.find((x) => x.id === c.supersedes_claim_id)} source={sources.data?.find((s) => s.id === c.source_id)?.name} basis={basis.get(c.id)} />
          ))}
        </ul>
      </Section>
    </Page>
  );
}

function Sayi({ href, icon: Icon, label, value, note, error }: { href: string; icon: LucideIcon; label: string; value?: number; note?: React.ReactNode; error: Error | null }) {
  return (
    <Link href={href} className="panel block min-w-0 p-4 transition-colors hover:bg-[#ffffff0d] sm:p-5">
      <span className="flex items-start justify-between gap-2 text-text-secondary">
        {label}
        <Icon aria-hidden strokeWidth={1.6} className="size-4.5 shrink-0" />
      </span>
      {value === undefined && !error ? <Skeleton className="mt-3 h-9 w-16" /> : <span className={cn("rakam mt-2.5 block whitespace-nowrap", (value ?? 0) >= 1_000_000 ? "text-2xl sm:text-4xl" : "text-4xl")}>{fmtInt(value)}</span>}
      <span className="mt-1 block min-h-5 text-sm text-text-tertiary">{error ? "alınamadı" : note}</span>
    </Link>
  );
}

/** Kısa listenin başındaki haber. "Tartmaya başla" kuyruğu bu kayıtla açar. */
function Siradaki({ items, error, onRetry }: { items?: QueueItem[]; error: Error | null; onRetry: () => void }) {
  const [at, setAt] = useState(0);
  const item = items?.[at % Math.max(1, items.length)];
  return (
    <section aria-label="Sıradaki haber" className="panel relative isolate flex min-h-58 min-w-0 flex-col overflow-hidden p-5">
      <span aria-hidden className="pointer-events-none absolute -top-10 -right-24 -z-10 size-88 bg-[radial-gradient(closest-side,#d5d7ea73,#d5d7ea1f_55%,transparent)]" />
      <h2 className="text-text-secondary">Sıradaki haber</h2>
      {error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : !items ? (
        <SkeletonRows count={2} />
      ) : !item ? (
        <EmptyState title="Kısa liste boş" description="Eşiğin üstünde bekleyen haber yok." />
      ) : (
        <>
          <p aria-live="polite" className="mt-3 line-clamp-3 max-w-[26ch] text-xl leading-snug text-balance wrap-anywhere">{firstLine(item.raw_content)}</p>
          <p className="mt-1.5 text-sm text-text-secondary">
            {item.host ?? "elle girildi"}, sinyali {fmtScore(item.signal_total)}
          </p>
          <div className="mt-auto flex flex-wrap gap-2.5 pt-5">
            <Button nativeButton={false} render={<Link href={`/observations/queue?id=${encodeURIComponent(item.id)}`} />}>
              Tartmaya başla
            </Button>
            {items.length > 1 && (
              <Button variant="outline" onClick={() => setAt((n) => (n + 1) % items.length)}>
                Sonraki haber
              </Button>
            )}
          </div>
        </>
      )}
    </section>
  );
}

/** Son eklenen iddia ve puanını neyin taşıdığı. Puanın eski hâli kayıtlı değildir, o yüzden önceki puan
 * yalnız iddia bir başkasının yerini aldıysa yazılır. */
function Degisiklik({ claim: c, old, source, basis }: { claim: Claim; old?: Claim; source?: string; basis?: ClaimBasis }) {
  const neden = basis && [
    basis.corroborated_by.length && `${fmtInt(basis.corroborated_by.length)} iddia doğruluyor`,
    basis.evidence_for.length && `${fmtInt(basis.evidence_for.length)} belge destekliyor`,
    basis.evidence_against.length && `${fmtInt(basis.evidence_against.length)} belge çürütüyor`,
    basis.contradicts.length && `${fmtInt(basis.contradicts.length)} iddiayla çelişiyor`,
  ].filter(Boolean).join(", ");
  return (
    <li className="flex items-center gap-5 border-b border-line py-3">
      <div className="min-w-0 flex-1">
        <Link href={`/claims/view?id=${encodeURIComponent(c.id)}`} className={cn("block leading-snug text-pretty wrap-anywhere hover:underline hover:decoration-line-strong hover:underline-offset-3", c.superseded_by_claim_id && "text-text-tertiary line-through")}>
          {firstLine(c.text)}
        </Link>
        <p className="mt-1 text-sm">
          {old && <span className="text-text-tertiary tabular-nums">{fmtScore(old.confidence)} → </span>}
          {basis && <span className="text-text-secondary">{neden ? neden[0].toLocaleUpperCase("tr") + neden.slice(1) : "Yalnız kaynağının puanı"}</span>}
        </p>
        <p className="mt-0.5 text-sm text-text-tertiary">
          {source && `${source}, `}
          {fmtRelative(c.created_at)}
          {old && `. “${firstLine(old.text, 60)}” iddiasının yerini aldı`}
        </p>
      </div>
      <Puan id={c.id} state={c.knowledge_state} confidence={c.confidence} />
    </li>
  );
}

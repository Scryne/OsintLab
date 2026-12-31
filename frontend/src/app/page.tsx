"use client";

import Link from "next/link";
import { useMemo } from "react";
import { api } from "@/lib/api";
import { useBasis } from "@/lib/basis";
import { bildirim } from "@/lib/bildirim";
import { firstLine, fmtInt, fmtRelative, fmtScore } from "@/lib/format";
import type { Claim, ClaimBasis } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { Page, PageHeader, Section } from "@/components/desk/page";
import { SignalMeter } from "@/components/desk/signal";
import { Savak } from "@/components/havza/savak";
import { Suzulme } from "@/components/havza/suzulme";
import { ExploitedPanel } from "@/components/pivot/exploited-panel";
import { CONFIDENCE_LABEL_TR, ConfidenceDistribution, SUPPORTED_THRESHOLD } from "@/components/provenance/confidence";
import { PriorityBadge } from "@/components/provenance/priority";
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
      <PageHeader title={title} />

      <div className="grid gap-x-16 gap-y-9 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:items-center">
        <section aria-label="Toplanan gözlemler nereye gitti">
          <Suzulme stats={stats} sources={sources.data?.length} error={queue.error} />
        </section>
        <nav aria-label="Elindeki kayıtlar" className="lg:border-l lg:border-line lg:pl-10">
          <ol className="grid grid-cols-3 gap-x-4 gap-y-5 lg:grid-cols-1">
            <Station href="/corroboration" value={claims.data ? live.length : undefined} label="geçerli iddia" note={claims.data && (contradicted ? `${fmtInt(contradicted)} çelişkili` : "çelişki yok")} error={claims.error} />
            <Station href="/entities" value={entities.data?.length} label="varlık" note={events.data && `${fmtInt(events.data.length)} olay`} error={entities.error} />
            <Station href="/investigations" value={openCases} label="açık soruşturma" note={investigations.data && `toplam ${fmtInt(investigations.data.length)}`} error={investigations.error} />
          </ol>
        </nav>
      </div>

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
                  <p className="line-clamp-2 leading-snug text-pretty wrap-anywhere">{firstLine(i.raw_content)}</p>
                  <p className="mt-1 text-sm text-text-tertiary">
                    {i.story_hosts.length > 1 ? `${i.story_hosts.length} site` : (i.host ?? "elle girildi")}, {fmtRelative(i.observed_at ?? i.created_at)}
                  </p>
                </div>
                <SignalMeter score={i.signal_total} threshold={queue.data?.high_signal_threshold ?? 0.4} max={queue.data?.items[0]?.signal_total} className="mt-1" />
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
            {urgent.map((item) => {
              const { konu, ne } = bildirim(item, claims.data);
              return (
              <li key={item.id} className="flex items-start gap-5 py-3">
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
        <ul className="-mt-3 grid gap-x-12 lg:grid-cols-2">
          {recent.map((c) => (
            <Degisiklik key={c.id} claim={c} old={claims.data?.find((x) => x.id === c.supersedes_claim_id)} source={sources.data?.find((s) => s.id === c.source_id)?.name} basis={basis.get(c.id)} />
          ))}
        </ul>
      </Section>
    </Page>
  );
}

/** Akışın dışında kalan sayı: gözlemden süzülmez, elde duran kayıttır. */
function Station({ href, value, label, note, error }: { href: string; value?: number; label: string; note?: React.ReactNode; error: Error | null }) {
  return (
    <li>
      <Link href={href} className="group block lg:flex lg:items-center lg:gap-5">
        {value === undefined && !error ? <Skeleton className="h-9 w-14" /> : <span className="block text-3xl leading-none font-medium tabular-nums sm:text-4xl lg:w-20 lg:text-right">{fmtInt(value)}</span>}
        <span className="block max-lg:mt-2">
          <span className="block font-medium group-hover:underline group-hover:decoration-line-strong group-hover:underline-offset-3">{label}</span>
          <span className="block min-h-5 text-sm text-text-tertiary tabular-nums">{error ? "alınamadı" : note}</span>
        </span>
      </Link>
    </li>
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
    <li className="flex items-start gap-4 py-3">
      <Savak confidence={c.confidence} basis={basis} contradicted={c.knowledge_state === "CONTRADICTED"} className="h-16 w-7" />
      <div className="min-w-0">
        <Link href={`/claims/view?id=${encodeURIComponent(c.id)}`} className={cn("block leading-snug text-pretty wrap-anywhere hover:underline hover:decoration-line-strong hover:underline-offset-3", c.superseded_by_claim_id && "text-text-tertiary line-through")}>
          {firstLine(c.text)}
        </Link>
        <p className="mt-1 text-sm">
          {old && <span className="text-text-tertiary tabular-nums">{fmtScore(old.confidence)} → </span>}
          <span className="font-semibold tabular-nums">{fmtScore(c.confidence)}</span> {CONFIDENCE_LABEL_TR[c.knowledge_state]}
          {basis && <span className="text-text-secondary">: {neden || "yalnız kaynağının puanı"}</span>}
        </p>
        <p className="mt-0.5 text-sm text-text-tertiary">
          {source && `${source}, `}
          {fmtRelative(c.created_at)}
          {old && `. “${firstLine(old.text, 60)}” iddiasının yerini aldı`}
        </p>
      </div>
    </li>
  );
}

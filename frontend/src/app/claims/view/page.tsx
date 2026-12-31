"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api, ApiError } from "@/lib/api";
import { firstLine, fmtDate, restLines } from "@/lib/format";
import { archiveStatusLabel, entityTypeLabel } from "@/lib/labels";
import { useApi } from "@/lib/use-api";
import { Columns, FactList, Page, PageHeader, RawText, Section } from "@/components/desk/page";
import { EvidenceLinkDialog } from "@/components/forms/evidence-link-dialog";
import { EnrichmentPanel } from "@/components/pivot/enrichment-panel";
import { SelectorChip } from "@/components/pivot/selector-chip";
import { ConfidenceRuler } from "@/components/provenance/confidence";
import { ConfidenceExplain } from "@/components/provenance/confidence-explain";
import { WhyMatters } from "@/components/provenance/why-matters-disclosure";
import { SkeletonDetail } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";

/** Bir iddia hakkında bilinen her şey: metni, puanının hesabı, dayanağı ve izi. */
export default function ClaimViewPage() {
  return (
    <Suspense fallback={<SkeletonDetail />}>
      <ClaimView />
    </Suspense>
  );
}

/** 404 burada "kayıt yok" demektir, hata değil. */
const absent = (err: unknown) => {
  if (err instanceof ApiError && err.status === 404) return null;
  throw err;
};

const none = <span className="text-text-tertiary">yok</span>;

function ClaimView() {
  const id = useSearchParams().get("id") ?? "";
  const { data: claim, error, reload } = useApi(() => (id ? api.claims.get(id) : Promise.resolve(null)), [id]);
  const source = useApi(() => (claim ? api.sources.get(claim.source_id) : Promise.resolve(null)), [claim?.source_id]);
  const entity = useApi(() => (claim?.about_entity_id ? api.entities.get(claim.about_entity_id) : Promise.resolve(null)), [claim?.about_entity_id]);
  const event = useApi(() => (claim?.about_event_id ? api.events.get(claim.about_event_id) : Promise.resolve(null)), [claim?.about_event_id]);
  const mentions = useApi(() => (id ? api.claims.mentions(id) : Promise.resolve([])), [id]);
  const selectors = useApi(() => (id ? api.selectors.forClaim(id) : Promise.resolve([])), [id]);
  const grade = useApi(() => (id ? api.selectors.claimGrade(id).catch(absent) : Promise.resolve(null)), [id, claim?.knowledge_state]);
  const archive = useApi(() => (id ? api.archive.forClaim(id).catch(absent) : Promise.resolve(null)), [id]);

  if (!id)
    return (
      <Page>
        <EmptyState title="Hangi iddia?" description="Bu sayfa bir iddia bağlantısıyla açılır. Aramadan ya da bir varlığın sayfasından gel." />
      </Page>
    );
  if (error) return <Page><ErrorState error={error} onRetry={reload} /></Page>;
  if (!claim) return <SkeletonDetail />;

  const title = firstLine(claim.text, 240);
  const body = restLines(claim.text);

  return (
    <Page>
      <PageHeader
        record={title}
        back={
          entity.data
            ? { href: `/entities/${entity.data.id}`, label: entity.data.name }
            : event.data
              ? { href: `/events/${event.data.id}`, label: event.data.title }
              : { href: "/", label: "Masa" }
        }
        title={title}
        actions={<EvidenceLinkDialog claimId={claim.id} onLinked={reload} />}
      />
      {claim.superseded_by_claim_id && (
        <p className="max-w-2xl border-l-2 border-line-strong pl-3">
          Bu iddianın yerini daha yeni bir iddia aldı.{" "}
          <Link href={`/claims/view?id=${encodeURIComponent(claim.superseded_by_claim_id)}`} className="link">
            Yeni iddiayı aç
          </Link>
        </p>
      )}
      <Columns
        main={
          <>
            <section aria-label="Güven">
              <ConfidenceRuler claimId={claim.id} state={claim.knowledge_state} confidence={claim.confidence} />
            </section>
            <Section title="Puanın hesabı">
              {/* Kanıt bağlanınca puan değişir; hesap da yeniden kurulur. */}
              <ConfidenceExplain key={claim.confidence} claimId={claim.id} />
            </Section>
            {body && <RawText>{body}</RawText>}
            <Section title="Neden önemli?">
              <WhyMatters claimId={claim.id} />
            </Section>
            <Section title="Bunu başka kim söylüyor?" hint="Haber araması iddianın başlığıyla yapılır. Bağımsız bir yayıncının haberini gözleme çevirirsen, bu iddianın olası doğrulayıcısı olarak önerilir.">
              <EnrichmentPanel targetId={`claim:${claim.id}`} />
            </Section>
          </>
        }
        side={
          <>
            <Section title="Künye">
              <FactList
                items={[
                  {
                    label: "Kaynak",
                    value: source.data ? (
                      <Link href={`/sources/${source.data.id}`} className="link">
                        {source.data.name}
                      </Link>
                    ) : source.error ? (
                      "okunamadı"
                    ) : (
                      "…"
                    ),
                  },
                  {
                    label: "Hakkında",
                    value: entity.data ? (
                      <Link href={`/entities/${entity.data.id}`} className="link">
                        {entity.data.name}
                      </Link>
                    ) : event.data ? (
                      <Link href={`/events/${event.data.id}`} className="link">
                        {event.data.title}
                      </Link>
                    ) : claim.about_entity_id || claim.about_event_id ? (
                      "…"
                    ) : (
                      "bir varlığa bağlı değil"
                    ),
                  },
                  ...(grade.data
                    ? [{ label: "NATO notu", value: `${grade.data.code}: ${grade.data.source_label.toLocaleLowerCase("tr")} kaynak, ${grade.data.info_label.toLocaleLowerCase("tr")} bilgi. ${grade.data.basis}.` }]
                    : []),
                  { label: "Geçerli", value: `${fmtDate(claim.valid_from)} tarihinden ${claim.valid_to ? `${fmtDate(claim.valid_to)} tarihine` : "bugüne"}` },
                ]}
              />
            </Section>
            <Section title="Kaynak sayfanın arşivi">
              {archive.error && <ErrorState error={archive.error} onRetry={archive.reload} />}
              {!archive.error &&
                (archive.data ? (
                  <FactList
                    items={[
                      { label: "Durum", value: archiveStatusLabel(archive.data.archive_status) },
                      ...(archive.data.archive_url
                        ? [
                            {
                              label: "Kopya",
                              value: (
                                <a href={archive.data.archive_url} target="_blank" rel="noopener noreferrer nofollow" className="link">
                                  Arşiv kopyasını aç
                                </a>
                              ),
                            },
                          ]
                        : []),
                      ...(archive.data.content_hash ? [{ label: "SHA-256", value: <span className="font-mono text-xs break-all">{archive.data.content_hash}</span> }] : []),
                    ]}
                  />
                ) : (
                  <p className="text-text-tertiary">
                    Arşiv kaydı yok.{" "}
                    <Link href="/archive" className="link">
                      Arşivle
                    </Link>
                  </p>
                ))}
            </Section>
            <Section title="Adı geçen varlıklar" count={mentions.data?.length || null}>
              {mentions.data?.length === 0 && none}
              <ul className="flex flex-col gap-1.5">
                {mentions.data?.map((m) => (
                  <li key={m.entity_id}>
                    <Link href={`/entities/${m.entity_id}`} className="hover:underline">
                      {m.name}
                    </Link>{" "}
                    <span className="text-sm text-text-tertiary">{entityTypeLabel(m.entity_type)}</span>
                  </li>
                ))}
              </ul>
            </Section>
            <Section title="Seçiciler" count={selectors.data?.length || null}>
              {selectors.data?.length === 0 && <p className="text-text-tertiary">Metinde alan adı, IP ya da açık numarası gibi bir gösterge yok.</p>}
              <div className="flex flex-wrap gap-1.5">
                {selectors.data?.map((s) => (
                  <SelectorChip key={s.id} id={s.id} kind={s.kind} value={s.value} />
                ))}
              </div>
            </Section>
          </>
        }
      />
    </Page>
  );
}

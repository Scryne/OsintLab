"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { errText, firstLine, fmtDate, fmtInt, fmtPercent, fmtScore } from "@/lib/format";
import { entityTypeLabel, statusLabel } from "@/lib/labels";
import { useApi } from "@/lib/use-api";
import type { EntityRecall, EntityRelation, KnowledgeState, RelationCandidate } from "@/lib/types";
import { Columns, FactList, Page, PageHeader, Section } from "@/components/desk/page";
import { useWatch, WatchButton } from "@/components/desk/watch-button";
import { NewClaimDialog } from "@/components/forms/claim-form";
import { ClaimContradictDialog, ClaimLinkDialog, ClaimSupersedeDialog } from "@/components/forms/claim-relations";
import { EntityAliasesDialog } from "@/components/forms/entity-aliases-dialog";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { EntityPicker } from "@/components/forms/pickers";
import { SameAsManualDialog } from "@/components/forms/same-as-manual-dialog";
import { TypeCombo } from "@/components/forms/type-combo";
import { EntityIntel } from "@/components/pivot/entity-intel";
import { ClaimRecord } from "@/components/provenance/claim-record";
import { ConfidenceBadge, ConfidenceDistribution, ConfidenceFilter } from "@/components/provenance/confidence";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Disclosure } from "@/components/ui/disclosure";
import { SkeletonDetail, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { TabCount, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";

export const RELATION_TYPES = ["geliştirdi", "sahibi", "ortağı", "rakibi", "parçası", "hedef aldı", "dava açtı", "yatırım yaptı", "satın aldı", "çalışıyor", "bulunduğu yer", "ilişkili"];

export function EntityDetail({ entityId }: { entityId: string }) {
  const en = useApi(() => api.entities.get(entityId), [entityId]);
  const rc = useApi(() => api.entities.recall(entityId), [entityId]);
  const relations = useApi(() => api.entities.listRelations(entityId), [entityId]);
  const relationCandidates = useApi(() => api.entities.relationCandidates(entityId), [entityId]);
  const watch = useWatch("Entity", entityId);
  const [tab, setTab] = useState("claims");

  const error = (!en.data && en.error) || (!rc.data && rc.error);
  if (error) {
    return (
      <Page>
        <ErrorState
          error={error}
          onRetry={() => {
            en.reload();
            rc.reload();
          }}
        />
      </Page>
    );
  }
  if (!en.data || !rc.data) return <SkeletonDetail />;
  const entity = en.data;
  const recall = rc.data;
  const claims = recall.related_claims;
  const live = claims.filter((c) => !c.superseded_by_claim_id);
  const ids = claims.map((c) => c.id);

  return (
    <Page>
      <PageHeader
        back={{ href: "/entities", label: "Varlıklar" }}
        record={entity.name}
        title={entity.name}
        lead={[entityTypeLabel(entity.entity_type), entity.aliases.length > 0 && `diğer adları ${entity.aliases.join(", ")}`].filter(Boolean).join(", ")}
        actions={
          <>
            <EntityAliasesDialog
              entity={entity}
              onSaved={() => {
                en.reload();
                rc.reload();
              }}
            />
            <WatchButton watch={watch} targetType="Entity" targetId={entityId} />
          </>
        }
      />

      {live.length > 0 && (
        <section aria-label="İddiaların güven dağılımı" className="panel p-4 sm:p-5">
          <ConfidenceDistribution claims={live} height={110} />
        </section>
      )}

      <Columns
        main={
          <Tabs value={tab} onValueChange={(v) => v && setTab(v)}>
            <TabsList aria-label="Varlık kaydı">
              <TabsTrigger value="claims">
                İddialar <TabCount value={claims.length} />
              </TabsTrigger>
              <TabsTrigger value="timeline">Zaman çizelgesi</TabsTrigger>
              {/* "Hakkında" ile "adı geçen" ayrı: tek listede birleşirse iddia sayısı yanlış okunur. */}
              <TabsTrigger value="mentions">
                Adının geçtiği <TabCount value={recall.mentioned_in.length} />
              </TabsTrigger>
              <TabsTrigger value="relations">
                İlişkiler <TabCount value={relations.data?.length} />
              </TabsTrigger>
              <TabsTrigger value="intel">Altyapı ve zenginleştirme</TabsTrigger>
            </TabsList>

            <TabsContent value="claims" className="panel mt-3.5 p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2 border-b border-line pb-4">
                <NewClaimDialog aboutEntityId={entityId} relatedClaims={claims} onCreated={rc.reload} />
                <ClaimLinkDialog entityId={entityId} onLinked={rc.reload} />
                <ClaimContradictDialog entityClaimIds={ids} onLinked={rc.reload} />
                <ClaimSupersedeDialog entityClaimIds={ids} onLinked={rc.reload} />
              </div>
              {claims.length === 0 && <EmptyState title="Bu varlık hakkında iddia yok" description="Yeni bir iddia ekle ya da var olan birini bu varlığa bağla." />}
              <ul className="divide-y divide-line">
                {claims.map((c) => (
                  <ClaimRecord key={c.id} claim={c} onChanged={rc.reload} />
                ))}
              </ul>
            </TabsContent>

            <TabsContent value="timeline" className="panel mt-3.5 p-4 sm:p-5">
              <Timeline recall={recall} />
            </TabsContent>

            <TabsContent value="mentions" className="panel mt-3.5 p-4 sm:p-5">
              <Mentions items={recall.mentioned_in} />
            </TabsContent>

            <TabsContent value="relations" className="panel mt-3.5 p-4 sm:p-5">
              <Relations
                entityId={entityId}
                name={entity.name}
                relations={relations}
                candidates={relationCandidates}
                onChanged={() => {
                  relations.reload();
                  relationCandidates.reload();
                }}
              />
            </TabsContent>

            <TabsContent value="intel" className="panel mt-3.5 p-4 sm:p-5">
              <EntityIntel entityId={entityId} name={entity.name} />
            </TabsContent>
          </Tabs>
        }
        side={
          <>
            <Section title="Olaylar" count={recall.related_events.length}>
              {recall.related_events.length === 0 && <p className="text-text-tertiary">Kayıtlı bir olaya karışmamış.</p>}
              <ul className="-mt-2 divide-y divide-line">
                {recall.related_events.map((e) => (
                  <li key={e.id} className="py-2.5">
                    <Link href={`/events/${e.id}`} className="leading-snug font-medium text-pretty hover:underline hover:decoration-line-strong hover:underline-offset-3">
                      {e.title}
                    </Link>
                    <span className="mt-1 flex flex-wrap gap-x-3 text-sm text-text-tertiary">
                      {e.occurred_at ? fmtDate(e.occurred_at) : `kayıt ${fmtDate(e.created_at)}`}
                      <ConfidenceBadge state={e.knowledge_state} confidence={e.confidence} />
                    </span>
                  </li>
                ))}
              </ul>
            </Section>
            <Section title="Soruşturmalar" count={recall.related_investigations.length}>
              {recall.related_investigations.length === 0 && <p className="text-text-tertiary">Hiçbir soruşturmanın kapsamında değil.</p>}
              <ul className="-mt-2 divide-y divide-line">
                {recall.related_investigations.map((i) => (
                  <li key={i.id} className="py-2.5">
                    <Link href={`/investigations/${i.id}`} className="font-medium hover:underline hover:decoration-line-strong hover:underline-offset-3">
                      {i.title}
                    </Link>
                    <span className="block text-sm text-text-tertiary">{statusLabel("investigation", i.status)}</span>
                  </li>
                ))}
              </ul>
            </Section>
            <SameAs entityId={entityId} confirmed={recall.same_as} onChanged={rc.reload} />
            <Section title="Kayıt">
              <FactList items={[{ label: "Tür", value: entityTypeLabel(entity.entity_type) }, { label: "Eklenme", value: fmtDate(entity.created_at) }]} />
            </Section>
          </>
        }
      />
    </Page>
  );
}

/** İddialar ve olaylar tek çizgide. Olay, kaydedildiği güne değil olduğu güne yerleşir. */
function Timeline({ recall }: { recall: EntityRecall }) {
  const [filter, setFilter] = useState<KnowledgeState | null>(null);
  const all = useMemo(() => {
    const claims = recall.related_claims.map((c) => ({
      id: c.id,
      href: `/claims/view?id=${encodeURIComponent(c.id)}`,
      title: firstLine(c.text),
      at: c.valid_from ?? c.created_at,
      kind: "İddia",
      state: c.knowledge_state,
      confidence: c.confidence,
      notes: [c.source_name, c.superseded_by_claim_id && "yerini daha yeni bir iddia aldı", c.via_entity_name && `aynı varlık olan ${c.via_entity_name} kaydından`],
    }));
    const events = recall.related_events.map((e) => ({
      id: e.id,
      href: `/events/${e.id}`,
      title: e.title,
      at: e.occurred_at ?? e.created_at,
      kind: "Olay",
      state: e.knowledge_state,
      confidence: e.confidence,
      notes: [e.event_type, !e.occurred_at && "olduğu gün girilmedi, kayıt tarihiyle duruyor", e.via_entity_name && `aynı varlık olan ${e.via_entity_name} kaydından`],
    }));
    return [...claims, ...events].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
  }, [recall]);
  const counts = useMemo(() => {
    const m: Partial<Record<KnowledgeState, number>> = {};
    for (const i of all) m[i.state] = (m[i.state] ?? 0) + 1;
    return m;
  }, [all]);
  const months = useMemo(() => {
    const m = new Map<string, typeof all>();
    for (const i of all) {
      if (filter && i.state !== filter) continue;
      const key = new Date(i.at).toLocaleDateString("tr-TR", { month: "long", year: "numeric" });
      m.set(key, [...(m.get(key) ?? []), i]);
    }
    return [...m];
  }, [all, filter]);

  if (all.length === 0) return <EmptyState title="Zaman çizelgesi boş" description="Bu varlığa bir iddia ya da olay bağlandığında tarih sırasıyla burada görünür." />;
  return (
    <div>
      <ConfidenceFilter active={filter} counts={counts} onSelect={setFilter} />
      {months.map(([month, items]) => (
        <section key={month} className="mt-6 grid gap-x-6 sm:grid-cols-[8rem_minmax(0,1fr)]">
          <h3 className="font-display text-text-secondary sm:sticky sm:top-4 sm:self-start sm:pt-3">{month}</h3>
          <ol className="divide-y divide-line border-t border-line">
            {items.map((i) => (
              <li key={i.kind + i.id} className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 py-3">
                <span className="text-right text-text-tertiary tabular-nums">{new Date(i.at).getDate()}</span>
                <span className="min-w-0">
                  <Link href={i.href} className="leading-snug text-pretty wrap-anywhere hover:underline hover:decoration-line-strong hover:underline-offset-3">
                    {i.title}
                  </Link>
                  <span className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-text-tertiary">
                    <span className="text-text-secondary">{i.kind}</span>
                    <ConfidenceBadge state={i.state} confidence={i.confidence} />
                    {i.notes.filter(Boolean).map((n) => (
                      <span key={String(n)}>{n}</span>
                    ))}
                  </span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function Mentions({ items }: { items: EntityRecall["mentioned_in"] }) {
  if (items.length === 0) {
    return (
      <EmptyState
        title="Adı başka bir iddiada geçmiyor"
        description="Metinlerde adı bulunduğunda Bağ Adayları sayfasından bağlayabilirsin."
        action={
          <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/claims/mentions" />}>
            Bağ adayları
          </Button>
        }
      />
    );
  }
  return (
    <>
      <p className="max-w-2xl leading-relaxed text-text-secondary">Bu iddialar bu varlık hakkında değil; adı metinlerinde geçiyor.</p>
      <ul className="mt-2 divide-y divide-line">
        {items.map((m) => (
          <li key={m.id} className="py-3">
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1">
              <Link href={`/claims/view?id=${encodeURIComponent(m.id)}`} className="min-w-0 flex-1 basis-72 leading-snug text-pretty wrap-anywhere hover:underline hover:decoration-line-strong hover:underline-offset-3">
                {firstLine(m.text)}
              </Link>
              <ConfidenceBadge state={m.knowledge_state} confidence={m.confidence} />
            </div>
            <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-text-tertiary">
              {m.subject_entity_id ? (
                <span>
                  Hakkında:{" "}
                  <Link href={`/entities/${m.subject_entity_id}`} className="text-text-secondary hover:text-foreground hover:underline">
                    {m.subject_entity_name}
                  </Link>
                </span>
              ) : m.about_event_id ? (
                <span>
                  Olay:{" "}
                  <Link href={`/events/${m.about_event_id}`} className="text-text-secondary hover:text-foreground hover:underline">
                    {m.about_event_title}
                  </Link>
                </span>
              ) : null}
              {m.matched_on && <span>metinde “{m.matched_on}”</span>}
              {m.via_entity_name && <span>aynı varlık olan {m.via_entity_name} kaydından</span>}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

type Api<T> = ReturnType<typeof useApi<T>>;

function Relations({ entityId, name, relations, candidates, onChanged }: { entityId: string; name: string; relations: Api<EntityRelation[]>; candidates: Api<RelationCandidate[]>; onChanged: () => void }) {
  const toast = useToast();
  return (
    <div className="flex flex-col gap-10">
      <div>
        <FormDialog
          trigger={<Button size="sm">İlişki ekle</Button>}
          title={`${name} ile ilişki`}
          description="İlişkinin ne olduğunu sen yazarsın; yönü bu varlıktan ötekine doğrudur."
        >
          <NewRelation entityId={entityId} onCreated={onChanged} />
        </FormDialog>
        {relations.error && <ErrorState error={relations.error} onRetry={relations.reload} />}
        {relations.loading && !relations.data && <SkeletonRows count={3} />}
        {relations.data?.length === 0 && <EmptyState title="Kayıtlı ilişki yok" description="Aşağıdaki adaylardan birini kur ya da elle ekle." />}
        {!!relations.data?.length && (
          <ul className="mt-4 divide-y divide-line border-t border-line">
            {relations.data.map((r) => {
              const out = r.direction === "OUTGOING";
              const other = (
                <Link href={`/entities/${r.entity_id}`} className="font-medium hover:underline hover:decoration-line-strong hover:underline-offset-3">
                  {r.name}
                </Link>
              );
              const self = <span className="text-text-secondary">{name}</span>;
              return (
                <li key={`${r.direction}-${r.entity_id}-${r.relation_type}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
                  <span className="flex min-w-0 flex-wrap items-baseline gap-x-2.5">
                    {out ? self : other}
                    <span className="text-text-tertiary">{r.relation_type}</span>
                    {out ? other : self}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="text-sm text-text-tertiary tabular-nums">güven {fmtScore(r.confidence)}</span>
                    <ConfirmButton
                      size="xs"
                      variant="ghost"
                      aria-label={`${r.name} ile “${r.relation_type}” ilişkisini kaldır`}
                      confirmLabel="Bu bağ graftan silinecek."
                      confirmAction="İlişkiyi kaldır"
                      onConfirm={async () => {
                        const [from, to] = out ? [entityId, r.entity_id] : [r.entity_id, entityId];
                        await api.entities.deleteRelation(from, to, r.relation_type);
                        toast("İlişki kaldırıldı.", "success");
                        onChanged();
                      }}
                    >
                      Kaldır
                    </ConfirmButton>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {candidates.error && <ErrorState error={candidates.error} onRetry={candidates.reload} />}
      {!!candidates.data?.length && (
        <Section title="İlişki adayları" count={candidates.data.length} hint="Aynı metinde ya da olayda geçiyorlar. Bu tek başına bir ilişki değildir; varsa ne olduğunu sen yaz.">
          <ul className="-mt-3 divide-y divide-line">
            {candidates.data.map((c) => (
              <RelationCandidateRow key={c.entity_id} entityId={entityId} name={name} candidate={c} onCreated={onChanged} />
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

function RelationCandidateRow({ entityId, name, candidate: c, onCreated }: { entityId: string; name: string; candidate: RelationCandidate; onCreated: () => void }) {
  const toast = useToast();
  const [type, setType] = useState("");
  const [busy, setBusy] = useState(false);
  const inputId = `iliski-${c.entity_id}`;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!type.trim() || busy) return;
    setBusy(true);
    try {
      await api.entities.createRelation(entityId, { to_entity_id: c.entity_id, relation_type: type.trim() });
      toast(`İlişki kuruldu: ${name} ${type.trim()} ${c.name}.`, "success");
      onCreated();
    } catch (err) {
      toast(errText(err, "İlişki kurulamadı."), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className="py-3.5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 flex-1 basis-60">
          <Link href={`/entities/${c.entity_id}`} className="font-medium hover:underline hover:decoration-line-strong hover:underline-offset-3">
            {c.name}
          </Link>
          <p className="text-sm text-text-tertiary">
            {[entityTypeLabel(c.entity_type), c.shared_event_count > 0 && `${c.shared_event_count} ortak olay`, c.co_mention_count > 0 && `${c.co_mention_count} iddiada birlikte`].filter(Boolean).join(", ")}
          </p>
        </div>
        <form onSubmit={submit} className="flex items-center gap-2">
          <label htmlFor={inputId} className="sr-only">
            {name} ile {c.name} arasındaki ilişki
          </label>
          <div className="w-44">
            <TypeCombo id={inputId} value={type} onChange={setType} suggestions={RELATION_TYPES} placeholder="İlişkiyi yaz" />
          </div>
          <Button type="submit" size="sm" variant="outline" disabled={busy || !type.trim()}>
            Kur
          </Button>
        </form>
      </div>
      {(c.evidence.length > 0 || c.shared_events.length > 0) && (
        <Disclosure label="Neden aday?" className="mt-1.5">
          <ul className="flex flex-col gap-1.5 text-sm leading-relaxed text-text-secondary">
            {c.shared_events.map((e) => (
              <li key={e.id}>
                Ortak olay:{" "}
                <Link href={`/events/${e.id}`} className="link">
                  {e.title}
                </Link>
              </li>
            ))}
            {c.evidence.map((e) => (
              <li key={e.claim_id}>
                <Link href={`/claims/view?id=${encodeURIComponent(e.claim_id)}`} className="hover:text-foreground hover:underline">
                  “{e.matched_on}”: {e.excerpt}
                </Link>
              </li>
            ))}
          </ul>
        </Disclosure>
      )}
    </li>
  );
}

function NewRelation({ entityId, onCreated }: { entityId: string; onCreated: () => void }) {
  const toast = useToast();
  const [targetId, setTargetId] = useState<string | null>(null);
  const [type, setType] = useState("");
  const [confidence, setConfidence] = useState(0.5);
  return (
    <DialogForm
      submitLabel="İlişkiyi ekle"
      busyLabel="Ekleniyor…"
      ready={!!targetId && !!type.trim()}
      onSubmit={async () => {
        await api.entities.createRelation(entityId, { to_entity_id: targetId as string, relation_type: type.trim(), confidence });
        toast("İlişki eklendi.", "success");
        onCreated();
      }}
    >
      <Field id="iliski-turu" label="İlişki">
        <TypeCombo id="iliski-turu" value={type} onChange={setType} suggestions={RELATION_TYPES} placeholder="Örnek: geliştirdi" />
      </Field>
      <Field id="iliski-hedef" label="Kiminle?">
        <EntityPicker id="iliski-hedef" value={targetId} onChange={setTargetId} exclude={[entityId]} />
      </Field>
      <Field id="iliski-guven" label="Ne kadar eminsin?">
        <div className="flex items-center gap-4">
          <input id="iliski-guven" type="range" min={0} max={1} step={0.05} value={confidence} onChange={(e) => setConfidence(Number(e.target.value))} className="h-6 flex-1 accent-foreground" />
          <output htmlFor="iliski-guven" className="w-10 text-right font-display text-lg font-medium tabular-nums">
            {fmtScore(confidence)}
          </output>
        </div>
      </Field>
    </DialogForm>
  );
}

function SameAs({ entityId, confirmed, onChanged }: { entityId: string; confirmed: EntityRecall["same_as"]; onChanged: () => void }) {
  const toast = useToast();
  const candidates = useApi(() => api.entities.sameAsCandidates(entityId), [entityId]);
  const pending = useApi(() => api.entities.pendingSameAs(), [entityId]);
  const [busy, setBusy] = useState(false);
  const mine = (pending.data ?? []).filter((p) => p.entity_a_id === entityId || p.entity_b_id === entityId);
  const suggested = new Set(mine.flatMap((p) => [p.entity_a_id, p.entity_b_id]));
  const open = (candidates.data ?? []).filter((c) => !suggested.has(c.entity_id));

  async function act(work: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await work();
      toast(done, "success");
      candidates.reload();
      pending.reload();
      onChanged();
    } catch (err) {
      toast(errText(err, "Karar kaydedilemedi."), "error");
    } finally {
      setBusy(false);
    }
  }

  const error = candidates.error ?? pending.error;
  return (
    <Section title="Aynı varlık olabilir" count={mine.length + open.length || null} aside={<SameAsManualDialog entityId={entityId} onSuggested={pending.reload} />}>
      {error && <ErrorState error={error} onRetry={() => (candidates.reload(), pending.reload())} />}
      {confirmed.length > 0 && (
        <p className="mb-2">
          Aynı varlık sayılan kayıtlar:{" "}
          {confirmed.map((o, i) => (
            <span key={o.id}>
              {i > 0 && ", "}
              <Link href={`/entities/${o.id}`} className="link">
                {o.name}
              </Link>
            </span>
          ))}
        </p>
      )}
      {!error && candidates.data && mine.length + open.length === 0 && confirmed.length === 0 && <p className="text-text-tertiary">Adı buna benzeyen başka bir varlık yok.</p>}
      <ul className="-mt-2 divide-y divide-line">
        {mine.map((p) => {
          const [otherId, other] = p.entity_a_id === entityId ? [p.entity_b_id, p.entity_b_name] : [p.entity_a_id, p.entity_a_name];
          return (
            <li key={otherId} className="py-2.5">
              <Link href={`/entities/${otherId}`} className="font-medium hover:underline hover:decoration-line-strong hover:underline-offset-3">
                {other}
              </Link>
              <span className="block text-sm text-text-tertiary">onayını bekliyor, ad benzerliği {fmtPercent(p.confidence)}</span>
              <span className="mt-2 flex flex-wrap gap-2">
                <ConfirmButton
                  size="xs"
                  variant="secondary"
                  confirmLabel="İki kayıt aynı varlık sayılacak."
                  confirmAction="Aynı olduğunu onayla"
                  onConfirm={() => act(() => api.entities.confirmSameAs(p.entity_a_id, p.entity_b_id), "İki kayıt aynı varlık olarak bağlandı.")}
                >
                  Aynı varlık
                </ConfirmButton>
                <Button size="xs" variant="outline" disabled={busy} onClick={() => act(() => api.entities.rejectSameAs(p.entity_a_id, p.entity_b_id), "Kayıtlar farklı varlık sayıldı.")}>
                  Farklı
                </Button>
              </span>
            </li>
          );
        })}
        {open.map((c) => (
          <li key={c.entity_id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
            <span className="min-w-0">
              <Link href={`/entities/${c.entity_id}`} className="font-medium hover:underline hover:decoration-line-strong hover:underline-offset-3">
                {c.name}
              </Link>
              <span className="block text-sm text-text-tertiary">ad benzerliği {fmtPercent(c.score)}</span>
            </span>
            <Button size="xs" variant="outline" disabled={busy} onClick={() => act(() => api.entities.suggestSameAs(entityId, c.entity_id), "Öneri eklendi, onayını bekliyor.")}>
              Aynı olabilir
            </Button>
          </li>
        ))}
      </ul>
      {(mine.length > 0 || open.length > 0) && <p className="mt-2 text-sm text-text-tertiary">{fmtInt(mine.length)} öneri onay bekliyor. Kayıtlar hiçbir durumda birleştirilmez.</p>}
    </Section>
  );
}

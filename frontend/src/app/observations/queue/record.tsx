"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ExternalLink, FileText } from "lucide-react";
import { api } from "@/lib/api";
import { errText, firstLine, fmtDateTime, fmtInt, fmtScore, hostOf, restLines } from "@/lib/format";
import { entityTypeLabel } from "@/lib/labels";
import { useBasis } from "@/lib/basis";
import type { Claim, Entity, ObservationCorroborationCandidate, ObservationPromoteResult, QueueItem, Source } from "@/lib/types";
import { SignalAccount } from "@/components/desk/signal";
import { SearchablePicker } from "@/components/forms/searchable-picker";
import { TypeCombo } from "@/components/forms/type-combo";
import { Akis, type Kol } from "@/components/havza/akis";
import { Savak } from "@/components/havza/savak";
import { CONFIDENCE_LABEL_TR, Puan, SUPPORTED_THRESHOLD } from "@/components/provenance/confidence";
import { InjectionWarning } from "@/components/provenance/injection-warning";
import { ProvenanceBlock } from "@/components/provenance/provenance-label";
import { SingleSourceNote } from "@/components/provenance/single-source-note";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/** Kaydın tartılması için gereken listeler. Sayfa bir kez yükler, her kayıtta yeniden istenmez. */
export type Havuz = {
  sources: Source[];
  entities: Entity[];
  claims: Claim[];
  candidates: ObservationCorroborationCandidate[];
  reload: () => void;
};

type Bag = "dogruluyor" | "celisiyor";
const SOURCE_WEIGHT = 0.4;
const FIRST = 4;

/** Seçili kayıt ve gideceği yer. Solda kayıt: kim söylüyor, kimin hakkında, metin, neden bu sırada; karar
 * çubuğu altta sabit. Sağda kapılar: açılacak yeni iddia ve aynı varlığın eldeki iddiaları. Kaynağın
 * puana katkısı kayıttan yeni iddianın savağına akar. */
export function QueueRecord({
  item,
  threshold,
  busy: dismissing,
  havuz,
  onDismiss,
  onDone,
}: {
  item: QueueItem;
  threshold: number;
  busy: boolean;
  havuz: Havuz;
  onDismiss: () => void;
  onDone: () => void;
}) {
  const toast = useToast();
  const root = useRef<HTMLDivElement>(null);
  const [sourceId, setSourceId] = useState<string | null>(item.suggested_source_id);
  const [entityId, setEntityId] = useState<string | null>(item.suggested_entity_id);
  const [bags, setBags] = useState<Record<string, Bag>>({});
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ObservationPromoteResult | null>(null);

  const source = havuz.sources.find((s) => s.id === sourceId) ?? null;
  const entity = havuz.entities.find((e) => e.id === entityId) ?? null;
  const share = source ? SOURCE_WEIGHT * source.reliability : 0;

  const suggested = useMemo(() => new Map(havuz.candidates.filter((c) => c.observation_id === item.id).map((c) => [c.claim_id, c])), [havuz.candidates, item.id]);
  const targets = useMemo(() => {
    const live = havuz.claims.filter((c) => !c.superseded_by_claim_id && !c.valid_to);
    return live
      .filter((c) => suggested.has(c.id) || (entityId && c.about_entity_id === entityId) || bags[c.id])
      .sort((a, b) => Number(suggested.has(b.id)) - Number(suggested.has(a.id)) || b.confidence - a.confidence);
  }, [havuz.claims, suggested, entityId, bags]);

  const corroborates = Object.keys(bags).filter((id) => bags[id] === "dogruluyor");
  const contradicts = Object.keys(bags).filter((id) => bags[id] === "celisiyor");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!sourceId || busy) return;
    setBusy(true);
    try {
      setResult(await api.observations.promote(item.id, { source_id: sourceId, about_entity_id: entityId, about_event_id: null, corroborates, contradicts }));
      havuz.reload();
    } catch (err) {
      toast(errText(err, "Terfi tamamlanamadı."), "error");
    } finally {
      setBusy(false);
    }
  }

  const kollar: Kol[] = [];
  if (share > 0) kollar.push({ from: "pay", to: "yeni/source_quality", color: "var(--kaynak)" });
  for (const c of targets) {
    const bag = bags[c.id];
    if (bag) kollar.push({ from: "bag", to: `hedef/${c.id}`, color: bag === "dogruluyor" ? "var(--dogrulayan)" : "var(--karsi)", w: 8, wTo: 14 });
    else if (suggested.has(c.id) && !result) kollar.push({ from: "bag", to: `hedef/${c.id}`, color: "var(--dogrulayan)", dotted: true });
  }

  const body = restLines(item.raw_content);
  const others = item.story_ids.length - 1;
  return (
    <div ref={root} className="relative grid gap-y-5 lg:h-full lg:grid-rows-[minmax(0,1fr)_auto] xl:grid-cols-[minmax(0,1fr)_21rem] xl:grid-rows-1 xl:gap-x-14">
      <form onSubmit={submit} data-kol="kayit" data-kol-kap className="relative flex min-h-0 min-w-0 flex-col lg:panel lg:overflow-y-auto lg:overscroll-contain">
        <div className="flex flex-1 flex-col gap-6 px-4 pt-6 pb-6 md:px-7">
          <div className="max-lg:pr-10 lg:max-xl:-order-2">
            <h2 className="text-xl leading-snug font-medium text-pretty wrap-anywhere">{firstLine(item.raw_content, 400)}</h2>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-secondary">
              {item.source_url ? (
                <a href={item.source_url} target="_blank" rel="noreferrer noopener" title={item.source_url} className="link inline-flex items-center gap-1">
                  {hostOf(item.source_url)}
                  <ExternalLink aria-hidden className="size-3" />
                </a>
              ) : (
                !item.from_evidence && <span>Elle girildi</span>
              )}
              {item.from_evidence && (
                <span className="inline-flex items-center gap-1">
                  <FileText aria-hidden className="size-3.5" />
                  {item.from_evidence.file_name ?? "Belge"}, sayfa {item.from_evidence.page_from}
                </span>
              )}
              <span>{fmtDateTime(item.observed_at ?? item.created_at)}</span>
              {item.text_source === "ocr" && <span className="text-priority-medium-text">OCR ile okundu, metni denetle</span>}
              {item.prior_decision && <span>{item.prior_decision === "DISMISSED" ? "Bu sayfanın önceki sürümünü elemiştin" : "Bu sayfanın önceki sürümünü tutmuştun"}</span>}
            </p>
          </div>

          {item.injection_hits?.length > 0 && (
            <div className="lg:max-xl:-order-1">
              <InjectionWarning hits={item.injection_hits} />
            </div>
          )}

          {result ? (
            <Promoted result={result} />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="relative flex min-w-0 flex-col gap-1.5">
                <Label htmlFor="terfi-kaynak">
                  Kim söylüyor?
                  {sourceId && sourceId === item.suggested_source_id && <span className="font-normal text-text-tertiary">öneri: adresten</span>}
                </Label>
                <SearchablePicker id="terfi-kaynak" items={havuz.sources.map((s) => ({ id: s.id, label: s.name, sublabel: s.source_type }))} value={sourceId} onChange={setSourceId} placeholder="Kaynak ara" />
                {!sourceId && item.host && (
                  <CreateSource
                    host={item.host}
                    onCreated={(id) => {
                      setSourceId(id);
                      havuz.reload();
                    }}
                  />
                )}
              </div>
              <div className="flex min-w-0 flex-col gap-1.5">
                <Label htmlFor="terfi-varlik">
                  Kimin hakkında?
                  {entityId && entityId === item.suggested_entity_id && <span className="font-normal text-text-tertiary">öneri: metinden</span>}
                </Label>
                <SearchablePicker
                  id="terfi-varlik"
                  items={havuz.entities.map((e) => ({ id: e.id, label: e.name, sublabel: entityTypeLabel(e.entity_type) }))}
                  value={entityId}
                  onChange={setEntityId}
                  placeholder="Varlık ara"
                />
                {!entityId && <p className="text-sm leading-snug text-priority-medium-text">Varlığa bağlanmayan iddia hiçbir varlık sayfasında görünmez.</p>}
              </div>
            </div>
          )}

          {/* Yan sütun yokken panel alçalır: okunacak metin seçimlerin önüne geçer. */}
          {body && (
            <div className="lg:max-xl:-order-1">
              <Metin key={item.id} text={body} />
            </div>
          )}

          {others > 0 && (
            <p className="text-sm leading-relaxed text-pretty text-text-secondary">
              Aynı haberin {others} kaydı daha var{item.story_hosts.length > 1 && `: ${item.story_hosts.join(", ")}`}. Haber topluyken eleme hepsine uygulanır, terfi yalnızca bu kayda.
            </p>
          )}

          <section aria-label="Sinyal hesabı">
            <h3 className="section-title mb-1">Neden bu sırada?</h3>
            <SignalAccount reasons={item.signal_reasons} score={item.signal_total} threshold={threshold} />
          </section>
        </div>

        <div className="sticky bottom-0 z-20 flex flex-wrap items-center gap-2 bg-[#17474f] px-4 py-3.5 shadow-[0_-16px_20px_-14px_#0009,inset_0_1px_0_#ffffff14] max-lg:pb-[max(0.875rem,env(safe-area-inset-bottom))] md:px-7 lg:rounded-b-2xl">
          {result ? (
            <>
              <Button autoFocus type="button" onClick={onDone}>
                Sıradaki kayıt
              </Button>
              <Button variant="outline" nativeButton={false} render={<Link href={`/claims/view?id=${encodeURIComponent(result.claim.id)}`} />}>
                İddiayı aç
              </Button>
            </>
          ) : (
            <>
              <Button id="terfi-onay" type="submit" disabled={busy || !sourceId}>
                {busy ? "Terfi ettiriliyor…" : "İddiaya terfi ettir"} <Kbd className="max-lg:hidden">T</Kbd>
              </Button>
              <Button type="button" variant="outline" disabled={busy || dismissing} onClick={onDismiss}>
                Ele <Kbd className="max-lg:hidden">E</Kbd>
              </Button>
              <Link href={`/observations?ids=${item.id}`} className="link ml-auto text-sm text-text-secondary">
                Kanıt ya da olay ekle
              </Link>
            </>
          )}
        </div>
        {/* Kolların başı: panelin sağ kenarında, kaynak seçiminin hizasında. */}
        <span aria-hidden data-kol="pay" className="pointer-events-none absolute top-28 right-0 w-1 rounded-l-xs bg-kaynak max-xl:hidden" style={{ height: `${share * 11}rem` }} />
        <span aria-hidden data-kol="bag" className="pointer-events-none absolute top-60 right-0 h-10 w-px max-xl:hidden" />
      </form>

      <aside data-kol-kap aria-label="Nereye bağlanır" className="flex min-h-0 min-w-0 flex-col gap-5 max-lg:px-4 max-lg:pb-6 lg:max-xl:grid lg:max-xl:max-h-44 lg:max-xl:grid-cols-2 lg:max-xl:gap-8 lg:overflow-y-auto lg:overscroll-contain xl:pr-1">
        <NewClaim source={source} share={share} result={result} />
        {targets.length > 0 && (
          <Targets
            title={entity ? `${entity.name} hakkında eldeki iddialar` : "Bağlanabileceği iddialar"}
            names={new Map(havuz.sources.map((s) => [s.id, s.name]))}
            claims={targets}
            suggested={suggested}
            bags={bags}
            locked={Boolean(result)}
            onBag={(id, bag) =>
              setBags((prev) => {
                const next = { ...prev };
                if (next[id] === bag) delete next[id];
                else next[id] = bag;
                return next;
              })
            }
          />
        )}
        {contradicts.length > 0 && !result && <p className="text-sm leading-relaxed text-pretty text-text-secondary">Çelişiyor dediğin iddia da yeni iddia da “Çelişkili” olur. Puanları değişmez, hiçbiri silinmez.</p>}
      </aside>
      <Akis kap={root} kollar={kollar} className="max-xl:hidden" />
    </div>
  );
}

/** Açılacak iddianın kapısı. Tek kaynağın getireceği puan terfiden önce kesin olarak bellidir. */
function NewClaim({ source, share, result }: { source: Source | null; share: number; result: ObservationPromoteResult | null }) {
  const claim = result?.claim;
  const basis = useBasis(claim ? [claim] : []);
  const parts = claim ? basis.get(claim.id) : { parts: { source_quality: share, independence: 0, evidence: 0, corroboration: 0 } };
  return (
    <section aria-label={claim ? "Açılan iddia" : "Açılacak iddia"} className="flex items-stretch gap-4">
      <Savak kol="yeni" confidence={claim?.confidence ?? share} basis={parts} contradicted={claim?.knowledge_state === "CONTRADICTED"} className="h-44 w-16 rounded-md" />
      <div className="flex min-w-0 flex-col">
        <h3 className="font-medium text-text-secondary">{claim ? "Açılan iddia" : "Terfi ettirirsen yeni iddia"}</h3>
        <p className="mt-1 text-4xl leading-none font-medium tabular-nums">{source || claim ? fmtScore(claim?.confidence ?? share) : "?"}</p>
        <p className="mt-2 text-sm leading-snug text-pretty text-text-secondary">
          {claim
            ? `${CONFIDENCE_LABEL_TR[claim.knowledge_state]} olarak kaydedildi.`
            : source
              ? `Tek kaynakla başlar. ${source.name} güvenilirliği ${fmtScore(source.reliability)}, katkısı bunun 0,40 katı.`
              : "Kaynağı seçince puanı belli olur."}
        </p>
        <p className="mt-auto pt-2 text-sm leading-snug text-pretty text-text-tertiary">Taralı kısım eksik: ikinci kaynak, belge, doğrulayan iddia.</p>
      </div>
    </section>
  );
}

function Targets({
  title,
  names,
  claims,
  suggested,
  bags,
  locked,
  onBag,
}: {
  title: string;
  /** Aynı şeyi söyleyen iddialar kaynağından ayırt edilir. */
  names: Map<string, string>;
  claims: Claim[];
  suggested: Map<string, ObservationCorroborationCandidate>;
  bags: Record<string, Bag>;
  locked: boolean;
  onBag: (id: string, bag: Bag) => void;
}) {
  const [all, setAll] = useState(false);
  const basis = useBasis(claims);
  const shown = all ? claims : claims.filter((c, i) => i < FIRST || bags[c.id]);
  return (
    <section aria-label={title}>
      <h3 className="font-medium text-text-secondary">{title}</h3>
      <ul className="mt-3 flex flex-col gap-4">
        {shown.map((c) => {
          const s = suggested.get(c.id);
          const bag = bags[c.id];
          return (
            <li key={c.id} className="flex items-start gap-3">
              <Savak kol={`hedef/${c.id}`} confidence={c.confidence} basis={basis.get(c.id)} contradicted={c.knowledge_state === "CONTRADICTED"} className="h-20 w-7" />
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-3">
                  <Link href={`/claims/view?id=${encodeURIComponent(c.id)}`} className="line-clamp-5 min-w-0 flex-1 leading-snug wrap-anywhere hover:underline hover:underline-offset-3">
                    {firstLine(c.text)}
                  </Link>
                  <Puan state={c.knowledge_state} confidence={c.confidence} className="[&>span:first-child]:text-lg" />
                </div>
                {names.get(c.source_id) && <p className="mt-0.5 text-sm text-text-tertiary">{names.get(c.source_id)}</p>}
                {s && (
                  <p className="mt-1 text-sm leading-snug text-text-secondary">
                    Sistem önerisi: {s.reasons[0] ?? s.shared_terms.join(", ")}
                    {s.projected_confidence != null && `. Doğruluyorsa ${fmtScore(s.projected_confidence)} olur.`}
                  </p>
                )}
                {!locked && (
                  <div role="group" aria-label={`Bu kayıt “${firstLine(c.text, 60)}” iddiasını`} className="mt-1.5 -ml-2 flex gap-1">
                    {(
                      [
                        ["dogruluyor", "Doğruluyor", "dolgu-dogrulayan"],
                        ["celisiyor", "Çelişiyor", "dolgu-karsi"],
                      ] as const
                    ).map(([key, label, fill]) => (
                      <button
                        key={key}
                        type="button"
                        aria-pressed={bag === key}
                        onClick={() => onBag(c.id, key)}
                        className={cn(
                          "inline-flex h-8 items-center gap-1.5 rounded-md px-2 text-sm font-medium transition-colors max-lg:h-11 max-lg:px-3",
                          bag === key ? "bg-karar text-karar-ink" : "text-text-secondary hover:bg-[#ffffff14] hover:text-foreground"
                        )}
                      >
                        <span aria-hidden className={cn("h-3 w-3.5 rounded-xs", fill)} />
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {claims.length > shown.length && (
        <Button type="button" size="sm" variant="ghost" className="mt-3 -ml-2" onClick={() => setAll(true)}>
          {fmtInt(claims.length - shown.length)} iddia daha
        </Button>
      )}
    </section>
  );
}

function Promoted({ result }: { result: ObservationPromoteResult }) {
  const { claim } = result;
  return (
    <div role="status" className="flex flex-col gap-4">
      <h3 className="section-title">Gözlem iddiaya dönüştü</h3>
      {claim.confidence < SUPPORTED_THRESHOLD && <SingleSourceNote />}
      {result.why_matters.length > 0 && (
        <ProvenanceBlock type="SYSTEM_INFERENCE">
          <ul className="flex flex-col gap-1.5">
            {result.why_matters.map((r) => (
              <li key={r.text}>{r.text}</li>
            ))}
          </ul>
        </ProvenanceBlock>
      )}
    </div>
  );
}

/** Kaynağın metni. Uzunsa ilk satırları görünür, gerisi istenince açılır. */
function Metin({ text }: { text: string }) {
  const long = text.length > 620;
  const [open, setOpen] = useState(!long);
  return (
    <section aria-label="Kaynağın metni">
      <div className={cn("untrusted relative rounded-lg px-4 py-3.5 leading-relaxed wrap-anywhere whitespace-pre-wrap", !open && "max-h-52 overflow-hidden [mask-image:linear-gradient(#000_70%,transparent)]")}>{text}</div>
      {long && (
        <Button type="button" size="sm" variant="ghost" className="mt-1.5 -ml-2" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {open ? "Metni kısalt" : `Metnin tamamı, ${fmtInt(text.length)} karakter`}
        </Button>
      )}
    </section>
  );
}

/** Kuyruktan çıkmadan kaynak kaydı açar. Güvenilirlik 0,5 ile başlar; değerini kullanıcı verir. */
function CreateSource({ host, onCreated }: { host: string; onCreated: (id: string) => void }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(host);
  const [type, setType] = useState("haber sitesi");
  const [reliability, setReliability] = useState("0.5");
  const [saving, setSaving] = useState(false);
  const value = Number(reliability);
  const valid = name.trim() !== "" && reliability !== "" && value >= 0 && value <= 1;

  if (!open) {
    return (
      <button type="button" className="link self-start text-[0.8125rem] text-text-secondary" onClick={() => setOpen(true)}>
        {host} için kaynak kaydı aç
      </button>
    );
  }

  async function save() {
    if (!valid || saving) return;
    setSaving(true);
    try {
      const source = await api.sources.create({ name: name.trim(), source_type: type.trim() || "haber sitesi", url: `https://${host}`, reliability: value });
      toast(`Kaynak eklendi: ${source.name}`, "success");
      onCreated(source.id);
    } catch (err) {
      toast(errText(err, "Kaynak eklenemedi."), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg bg-[#00000029] p-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="yeni-kaynak-ad">Kaynağın adı</Label>
        <Input id="yeni-kaynak-ad" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="yeni-kaynak-tur">Tür</Label>
        <TypeCombo id="yeni-kaynak-tur" value={type} onChange={setType} suggestions={["haber sitesi", "resmi açıklama", "sosyal medya", "blog", "rapor"]} />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="yeni-kaynak-guven">Güvenilirlik, 0 ile 1 arası</Label>
        <Input id="yeni-kaynak-guven" type="number" min={0} max={1} step={0.05} value={reliability} aria-invalid={!valid} onChange={(e) => setReliability(e.target.value)} />
      </div>
      <div className="flex gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={save} disabled={saving || !valid}>
          {saving ? "Ekleniyor…" : "Kaynağı ekle"}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Vazgeç
        </Button>
      </div>
    </div>
  );
}

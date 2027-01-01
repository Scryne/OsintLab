"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Copy } from "lucide-react";
import { api } from "@/lib/api";
import { errText, fileName, fmtDateTime, fmtInt, hostOf } from "@/lib/format";
import { entityTypeLabel, statusLabel } from "@/lib/labels";
import { ORIGIN_LABELS, relationLabel, type SelectorDetail, type SelectorKind, type SelectorPivot } from "@/lib/types-pivot";
import { useApi } from "@/lib/use-api";
import { Page, PageHeader, Section } from "@/components/desk/page";
import { useWatch, WatchButton } from "@/components/desk/watch-button";
import { DialogForm, Field, FormDialog, Consequence } from "@/components/forms/form-dialog";
import { EntityPicker } from "@/components/forms/pickers";
import { EnrichmentPanel } from "@/components/pivot/enrichment-panel";
import { PivotGraphView } from "@/components/pivot/pivot-graph";
import { SelectorChip } from "@/components/pivot/selector-chip";
import { DorkList, ToolLinks } from "@/components/pivot/tool-links";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { SkeletonDetail } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { TabCount, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";

/** Altyapı izlemenin kapsadığı türler; backend `selectorwatch.WATCH_MODULES` ile aynı. */
const WATCHABLE = new Set<SelectorKind>(["domain", "email", "ip", "asn", "cve", "btc", "eth"]);
const BACK = { href: "/selectors", label: "Seçiciler" };

export default function SelectorViewPage() {
  return (
    <Suspense fallback={<Page><SkeletonDetail /></Page>}>
      <SelectorView />
    </Suspense>
  );
}

function SelectorView() {
  const id = useSearchParams().get("id") ?? "";
  const { data, error, loading, reload } = useApi(() => (id ? api.selectors.detail(id) : Promise.resolve(null)), [id]);
  if (data) return <Detail key={data.selector.id} data={data} reload={reload} />;
  return (
    <Page>
      <PageHeader title="Seçici" back={BACK} />
      {!id && <EmptyState title="Hangi seçici olduğu belirtilmemiş" description="Seçiciler listesinden birini aç." />}
      {loading && id && <SkeletonDetail />}
      {error && <ErrorState error={error} onRetry={reload} />}
    </Page>
  );
}

function Detail({ data, reload }: { data: SelectorDetail; reload: () => void }) {
  const toast = useToast();
  const sel = data.selector;
  const ignored = sel.status === "IGNORED";
  const [graphKey, setGraphKey] = useState(0);
  const [lat, lon] = sel.value.split(",").map((v) => v.trim());

  const groups = useMemo(() => {
    const m = new Map<string, SelectorPivot[]>();
    for (const p of data.pivots) {
      const k = relationLabel(p.relation, p.direction);
      m.set(k, [...(m.get(k) ?? []), p]);
    }
    return [...m];
  }, [data.pivots]);

  async function setIgnored(next: boolean) {
    try {
      await api.selectors.update(sel.id, { status: next ? "IGNORED" : "ACTIVE" });
      toast(next ? "Seçici listeden çıkarıldı. Kaydı ve geçtiği yerler duruyor." : "Seçici listeye geri alındı.", "success", next ? { action: { label: "Geri al", onClick: () => setIgnored(false) } } : undefined);
      reload();
    } catch (err) {
      toast(errText(err, "Seçici güncellenemedi."), "error");
    }
  }

  const seen = [
    data.observation_count ? `${fmtInt(data.observation_count)} gözlemde` : null,
    data.source_hosts.length ? `${fmtInt(data.source_hosts.length)} ayrı sitede` : null,
    data.documents.length ? `${fmtInt(data.documents.length)} belgede` : null,
  ].filter(Boolean);

  return (
    <Page>
      <PageHeader
        back={BACK}
        record={sel.value}
        title={
          <span className="flex items-start gap-2">
            <span className="min-w-0 font-mono text-[1.375rem] leading-snug break-all">{sel.value}</span>
            <CopyButton value={sel.value} />
          </span>
        }
        lead={`${data.label}, ${ORIGIN_LABELS[sel.origin]}. ${seen.length ? `${seen.join(", ")} geçiyor` : "Toplanan metinlerde geçmiyor"}${ignored ? ". Yanlış eşleşme olarak listeden çıkarılmış" : ""}.`}
        actions={
          <>
            {sel.kind === "coord" && (
              <Button size="sm" variant="outline" nativeButton={false} render={<Link href={`/tools?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon ?? "")}#gunes`} />}>
                Gölgeden saat bul
              </Button>
            )}
            {WATCHABLE.has(sel.kind) && <Watch id={sel.id} />}
            <Button size="sm" variant="outline" onClick={() => setIgnored(!ignored)}>
              {ignored ? "Listeye geri al" : "Yanlış eşleşme, çıkar"}
            </Button>
          </>
        }
      />
      <Note id={sel.id} note={sel.note ?? ""} onSaved={reload} />

      <Tabs defaultValue="enrich">
        <div className="overflow-x-auto">
          <TabsList className="w-max min-w-full">
            <TabsTrigger value="enrich">Zenginleştirme</TabsTrigger>
            <TabsTrigger value="pivots">
              Bağlantılar <TabCount value={data.pivots.length} />
            </TabsTrigger>
            <TabsTrigger value="seen">
              Görüldüğü yerler <TabCount value={data.observation_count + data.documents.length} />
            </TabsTrigger>
            <TabsTrigger value="tools">Dış araçlar</TabsTrigger>
            <TabsTrigger value="links">
              Varlıklar <TabCount value={data.entities.length} />
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="enrich" className="panel mt-3.5 p-4 sm:p-5">
          <EnrichmentPanel
            targetId={sel.id}
            onPivotsChanged={() => {
              reload();
              setGraphKey((k) => k + 1);
            }}
          />
        </TabsContent>

        <TabsContent value="pivots" className="panel mt-3.5 flex flex-col gap-8 p-4 sm:p-5">
          <PivotGraphView key={graphKey} selectorId={sel.id} />
          {groups.map(([label, items]) => (
            <Section key={label} title={label} count={items.length}>
              <div className="flex flex-wrap gap-1.5">
                {items.map((p) => (
                  <SelectorChip key={`${p.id}-${p.relation}-${p.direction}`} id={p.id} kind={p.kind} value={p.value} />
                ))}
              </div>
            </Section>
          ))}
          {data.co_occurring.length > 0 && (
            <Section title="Aynı metinlerde geçenler" count={data.co_occurring.length} hint="Birlikte geçmek bağ kanıtı değildir, yalnız bakılacak yer gösterir.">
              <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
                {data.co_occurring.map((c) => (
                  <li key={c.id} className="inline-flex max-w-full items-center gap-1.5">
                    <SelectorChip id={c.id} kind={c.kind} value={c.value} />
                    <span className="shrink-0 text-sm text-text-tertiary tabular-nums">{fmtInt(c.shared)} metin</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
        </TabsContent>

        <TabsContent value="seen" className="panel mt-3.5 p-4 sm:p-5">
          <Seen data={data} />
        </TabsContent>

        <TabsContent value="tools" className="panel mt-3.5 flex flex-col gap-8 p-4 sm:p-5">
          <ToolLinks kind={sel.kind} value={sel.value} />
          <Section title="Hazır arama sorguları">
            <DorkList kind={sel.kind} value={sel.value} />
          </Section>
        </TabsContent>

        <TabsContent value="links" className="panel mt-3.5 p-4 sm:p-5">
          <EntityLinks data={data} onChanged={reload} />
        </TabsContent>
      </Tabs>
    </Page>
  );
}

function CopyButton({ value }: { value: string }) {
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  return (
    <Button
      size="icon-sm"
      variant="ghost"
      aria-label={copied ? "Kopyalandı" : "Değeri kopyala"}
      onClick={() =>
        navigator.clipboard.writeText(value).then(
          () => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          },
          () => toast("Panoya yazılamadı. Değeri seçip elle kopyalayabilirsin.", "error")
        )
      }
    >
      {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
    </Button>
  );
}

function Watch({ id }: { id: string }) {
  const watch = useWatch("Selector", id);
  // İlk koşu karşılaştırma noktasıdır: günlük denetimler bununla kıyaslanır.
  return <WatchButton watch={watch} targetType="Selector" targetId={id} onStarted={() => api.selectors.watchCheck(id)} />;
}

function Note({ id, note, onSaved }: { id: string; note: string; onSaved: () => void }) {
  const [value, setValue] = useState(note);
  return (
    <div className="-mt-4 flex flex-wrap items-start gap-x-4 gap-y-1">
      {note && <p className="tas max-w-prose rounded-lg px-4 py-3 whitespace-pre-wrap">{note}</p>}
      <FormDialog trigger={<Button size="sm" variant="ghost" className={note ? "" : "-ml-2.5"} onClick={() => setValue(note)}>{note ? "Notu düzenle" : "Not ekle"}</Button>} title="Seçici notu" description="Senin yorumun. Güven puanına girmez.">
        <DialogForm
          submitLabel="Notu kaydet"
          ready={value !== note}
          onSubmit={async () => {
            await api.selectors.update(id, { note: value.trim() });
            onSaved();
          }}
        >
          <Field id="selector-note" label="Not">
            <Textarea id="selector-note" rows={4} value={value} onChange={(e) => setValue(e.target.value)} />
          </Field>
        </DialogForm>
      </FormDialog>
    </div>
  );
}

function Seen({ data }: { data: SelectorDetail }) {
  if (!data.sightings.length && !data.documents.length) {
    return <EmptyState title="Toplanan metinlerde geçmiyor" description="Bu seçici elle ya da bir dış kaynak yanıtından eklendi." />;
  }
  return (
    <div>
      {data.source_hosts.length > 0 && <p className="mb-3 text-sm text-text-secondary">Göründüğü siteler: {data.source_hosts.join(", ")}</p>}
      <ul className="divide-y divide-line border-t border-line">
        {data.documents.map((d) => (
          <li key={d.evidence_id} className="py-3">
            <Link href={`/evidence?id=${d.evidence_id}`} className="font-medium break-all hover:underline">
              {fileName(d.file_path) || "Adsız belge"}
            </Link>
            <Context text={d.context} />
          </li>
        ))}
        {/* Bir gözlemden birden çok iddia çıkmışsa aynı gözlem her iddia için bir satır döner. */}
        {data.sightings.map((s, i) => (
          <li key={`${s.observation_id}-${s.claim_id ?? i}`} className="py-3">
            <p className="flex flex-wrap items-baseline gap-x-4 gap-y-0.5 text-sm text-text-tertiary">
              <Link href={`/observations?ids=${s.observation_id}`} className="link tabular-nums">
                {fmtDateTime(s.observed_at)}
              </Link>
              {s.source_url && (
                <a href={s.source_url} target="_blank" rel="noopener noreferrer nofollow" className="link">
                  {hostOf(s.source_url)}
                </a>
              )}
              {s.claim_id && (
                <Link href={`/claims/view?id=${s.claim_id}`} className="link">
                  İddiası: {statusLabel("knowledge", s.claim_state)}
                </Link>
              )}
              {(s.occurrences ?? 1) > 1 && <span>{s.occurrences} kez geçiyor</span>}
              {s.defanged && <span>zararsızlaştırılmış yazılmış</span>}
            </p>
            <Context text={s.context} />
          </li>
        ))}
      </ul>
      {data.observation_count > data.sightings.length && <p className="mt-3 text-sm text-text-tertiary">İlk {fmtInt(data.sightings.length)} geçiş gösteriliyor.</p>}
    </div>
  );
}

/** Toplanan metin güvenilmeyen veridir: yalnız gösterilir. */
const Context = ({ text }: { text: string | null }) => (text ? <p className="untrusted mt-1.5 px-3 py-2 wrap-anywhere">…{text}…</p> : null);

function EntityLinks({ data, onChanged }: { data: SelectorDetail; onChanged: () => void }) {
  const toast = useToast();
  const [target, setTarget] = useState<string | null>(null);
  return (
    <Section
      title="Bağlı varlıklar"
      count={data.entities.length}
      aside={
        <FormDialog trigger={<Button size="sm">Varlığa bağla</Button>} title="Seçiciyi bir varlığa bağla" description={data.selector.value}>
          <DialogForm
            submitLabel="Varlığa bağla"
            ready={!!target}
            onSubmit={async () => {
              await api.selectors.linkEntity(data.selector.id, target as string);
              setTarget(null);
              toast("Seçici varlığa bağlandı.", "success");
              onChanged();
            }}
          >
            <Field id="selector-entity" label="Varlık">
              <EntityPicker id="selector-entity" exclude={data.entities.map((e) => e.id)} value={target} onChange={setTarget} />
            </Field>
            <Consequence>Bu bir iddiadır: “bu gösterge şu kuruma ait.” Sistem bağı kendisi kurmaz, zenginleştirme yalnız aday gösterir.</Consequence>
          </DialogForm>
        </FormDialog>
      }
    >
      {data.entities.length === 0 && <p className="text-text-secondary">Henüz bir varlığa bağlı değil.</p>}
      <ul className="-mt-3 divide-y divide-line">
        {data.entities.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
            <span>
              <Link href={`/entities/${e.id}`} className="font-medium hover:underline">
                {e.name}
              </Link>
              <span className="ml-3 text-sm text-text-tertiary">{entityTypeLabel(e.entity_type)}</span>
            </span>
            <ConfirmButton
              variant="ghost"
              confirmLabel="Bağ kalkar, iki kayıt da kalır."
              confirmAction="Bağı kaldır"
              aria-label={`${e.name} bağını kaldır`}
              onConfirm={async () => {
                await api.selectors.unlinkEntity(data.selector.id, e.id);
                onChanged();
              }}
            >
              Bağı kaldır
            </ConfirmButton>
          </li>
        ))}
      </ul>
    </Section>
  );
}

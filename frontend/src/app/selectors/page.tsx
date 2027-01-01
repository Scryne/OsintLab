"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { API_BASE, api } from "@/lib/api";
import { errText, fmtDate, fmtInt, fmtScore } from "@/lib/format";
import { KIND_LABELS, ORIGIN_LABELS, selectorHref, type ExtractedSelector, type SelectorKind } from "@/lib/types-pivot";
import { useApi } from "@/lib/use-api";
import { Page, PageHeader } from "@/components/desk/page";
import { CellBar, Table, Td, Th } from "@/components/desk/table";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { QuickPivot } from "@/components/pivot/quick-pivot";
import { SelectorChip } from "@/components/pivot/selector-chip";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Choices } from "@/components/ui/choice";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";

const STEP = 100;
const SORTS = { sightings: "En çok görülen", recent: "En son görülen", value: "Değere göre" };

/** Seçici indeksi: toplanan metinlerdeki makine-okunur göstergeler ve nerede görüldükleri. */
export default function SelectorsPage() {
  const toast = useToast();
  const [kind, setKind] = useState<SelectorKind | "">("");
  const [q, setQ] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("sightings");
  const [ignored, setIgnored] = useState(false);
  const [kevOnly, setKevOnly] = useState(false);
  const [limit, setLimit] = useState(STEP);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery(q.trim());
      setLimit(STEP);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const { data: kinds, reload: reloadKinds } = useApi(() => api.selectors.kinds(), []);
  const { data, error, loading, reload } = useApi(
    () => api.selectors.list({ kind: kind || undefined, q: query || undefined, sort, limit, include_ignored: ignored, flag: kevOnly ? "kev" : undefined }),
    [kind, query, sort, limit, ignored, kevOnly]
  );
  const present = (kinds ?? []).filter((k) => k.count > 0);
  const total = present.reduce((a, k) => a + k.count, 0);
  const filtered = !!(query || kind || kevOnly);
  const max = Math.max(1, ...(data?.items ?? []).map((s) => s.observation_count));

  function refresh() {
    reload();
    reloadKinds();
  }

  async function reindex() {
    setScanning(true);
    try {
      const r = await api.selectors.reindex();
      toast(`${fmtInt(r.observations_scanned)} gözlem ve ${fmtInt(r.evidence_scanned)} belge tarandı, ${fmtInt(r.new_sightings)} yeni geçiş bulundu. ${fmtScore(r.duration_seconds)} saniye sürdü.`, "success");
      refresh();
    } catch (err) {
      toast(errText(err, "Metinler taranamadı."), "error");
    } finally {
      setScanning(false);
    }
  }

  return (
    <Page>
      <PageHeader
        title={!kinds ? "Seçiciler" : total ? `Toplanan metinlerden ${fmtInt(total)} seçici çıktı` : "Henüz seçici yok"}
        lead="Alan adı, IP, özet, CVE gibi makine-okunur göstergeler. Her biri nerede görüldüğüne bağlıdır, birinden ötekine kaynağıyla geçilir. Kullanıcı adı ve telefon gibi kişi göstergeleri bilerek yoktur."
        actions={
          <>
            <FormDialog wide trigger={<Button variant="outline">Metinden çıkar</Button>} title="Metinden seçici çıkar" description="Rapor, güvenlik bülteni ya da e-posta başlığı yapıştır. Önce ne bulunduğunu görürsün, seçmediğin hiçbir şey kaydedilmez.">
              <Extract onAdded={refresh} />
            </FormDialog>
            <Button variant="outline" onClick={reindex} disabled={scanning}>
              {scanning ? "Taranıyor…" : "Metinleri yeniden tara"}
            </Button>
          </>
        }
      />
      <div className="max-w-2xl">
        <QuickPivot />
      </div>

      <div className="flex flex-col gap-3">
        <Choices
          label="Seçici türü"
          value={kind}
          onChange={(v) => {
            setKind(v);
            setLimit(STEP);
          }}
          options={[{ value: "" as const, label: "Hepsi", count: kinds ? total : undefined }, ...present.map((k) => ({ value: k.kind, label: KIND_LABELS[k.kind], count: k.count }))]}
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Değerde ara" aria-label="Seçici değerinde ara" className="w-full sm:w-64" />
          <Select value={sort} items={SORTS} onValueChange={(v) => v && setSort(v)}>
            <SelectTrigger aria-label="Sıralama" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(SORTS).map(([v, label]) => (
                <SelectItem key={v} value={v}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <label className="flex cursor-pointer items-center gap-2 text-text-secondary">
            <Checkbox
              checked={kevOnly}
              onCheckedChange={(v) => {
                setKevOnly(v);
                setLimit(STEP);
              }}
              aria-label="Yalnız sömürüldüğü bilinen açıklar"
            />
            Yalnız sömürüldüğü bilinen açıklar
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-text-secondary">
            <Checkbox checked={ignored} onCheckedChange={setIgnored} aria-label="Çıkarılanları da göster" />
            Çıkarılanları da göster
          </label>
          <ExportLinks kind={kind} q={query} kevOnly={kevOnly} />
        </div>
        {kind && <BulkEnrich key={kind} kind={kind} onFinished={reload} />}
      </div>

      {loading && !data && <SkeletonRows count={8} />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data?.items.length === 0 && (
        <EmptyState
          title={filtered ? "Bu süzgeçle seçici yok" : "Henüz seçici yok"}
          description={filtered ? "Süzgeci gevşet ya da başka bir değer ara." : "Toplayıcılardan içerik geldikçe kendiliğinden çıkarılır. Elindeki bir değeri yukarıya yapıştırıp da başlayabilirsin."}
        />
      )}
      {!!data?.items.length && (
        <div>
          <p role="status" className="mb-1 text-sm text-text-tertiary">
            {fmtInt(data.total)} seçici
          </p>
          <Table className="sm:panel sm:px-5 sm:pt-4 sm:pb-2" caption="Seçiciler">
            <thead>
              <tr>
                <Th>Seçici</Th>
                <Th num>Gözlem</Th>
                <Th num>Belge</Th>
                <Th num>Zenginleştirme</Th>
                <Th num>Son görülme</Th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((s) => (
                <tr key={s.id}>
                  <Td className="max-w-md min-w-60">
                    <Link href={selectorHref(s.id)} className={`font-mono text-xs break-all hover:underline ${s.status === "IGNORED" ? "text-text-tertiary line-through" : ""}`}>
                      {s.value}
                    </Link>
                    <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-text-tertiary">
                      {KIND_LABELS[s.kind]}
                      {s.origin !== "extracted" && <span>{ORIGIN_LABELS[s.origin]}</span>}
                      {s.flags?.includes("KEV") && (
                        <Badge variant="outline" className="border-karsi/50 text-priority-high-text" title="CISA KEV kataloğunda: gerçekte sömürüldüğü kayıtlı">
                          sömürülüyor
                        </Badge>
                      )}
                    </span>
                  </Td>
                  <Td ad="Gözlem" num>
                    {fmtInt(s.observation_count)}
                    <CellBar value={s.observation_count} max={max} />
                  </Td>
                  <Td ad="Belge" num>{fmtInt(s.evidence_count)}</Td>
                  <Td ad="Zenginleştirme" num>{fmtInt(s.enrichment_count)}</Td>
                  <Td ad="Son görülme" num>{fmtDate(s.last_seen)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
          {data.total > data.items.length && (
            <Button variant="outline" className="mt-4" onClick={() => setLimit((l) => l + STEP)}>
              Daha fazla göster ({fmtInt(data.total - data.items.length)} kaldı)
            </Button>
          )}
        </div>
      )}
    </Page>
  );
}

function Extract({ onAdded }: { onAdded: () => void }) {
  const toast = useToast();
  const [text, setText] = useState("");
  const [found, setFound] = useState<ExtractedSelector[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());

  async function submit(): Promise<void | false> {
    if (!found) {
      const res = await api.selectors.extract(text);
      setFound(res);
      setPicked(new Set(res.map((r) => r.id)));
      return false;
    }
    const items = found.filter((f) => picked.has(f.id));
    const results = await Promise.allSettled(items.map((f) => api.selectors.create(f.value, "metinden elle çıkarıldı")));
    const failed = items.filter((_, i) => results[i].status === "rejected");
    if (failed.length < items.length) onAdded();
    if (failed.length) throw new Error(`${items.length - failed.length} seçici eklendi, ${failed.length} tanesi eklenemedi: ${failed.slice(0, 5).map((f) => f.value).join(", ")}`);
    toast(`${items.length} seçici eklendi.`, "success");
  }

  return (
    <DialogForm submitLabel={found ? `${picked.size} seçiciyi ekle` : "Seçicileri bul"} busyLabel={found ? "Ekleniyor…" : "Aranıyor…"} ready={found ? picked.size > 0 : !!text.trim()} onSubmit={submit}>
      <Field id="extract-text" label="Metin">
        <Textarea
          id="extract-text"
          rows={found ? 3 : 8}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setFound(null);
          }}
          className="font-mono text-xs"
        />
      </Field>
      {found?.length === 0 && <p className="text-text-secondary">Bu metinde seçici bulunamadı.</p>}
      {!!found?.length && (
        <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-lg bg-well px-3">
          {found.map((f) => (
            <li key={f.id} className="flex items-start gap-3 py-2.5 pl-1">
              <Checkbox
                className="mt-1.5"
                checked={picked.has(f.id)}
                onCheckedChange={(on) =>
                  setPicked((p) => {
                    const n = new Set(p);
                    if (on) n.add(f.id);
                    else n.delete(f.id);
                    return n;
                  })
                }
                aria-label={`${f.value} seç`}
              />
              <div className="min-w-0">
                <SelectorChip id={f.id} kind={f.kind} value={f.value} link={false} />
                <p className="untrusted mt-1 line-clamp-2 px-2 py-1 wrap-anywhere">{f.context}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </DialogForm>
  );
}

/** Seçili türün tamamını bir modüle sorar; yalnız daha önce sorulmamış olanlar gider. */
function BulkEnrich({ kind, onFinished }: { kind: SelectorKind; onFinished: () => void }) {
  const toast = useToast();
  const { data: modules } = useApi(() => api.enrichment.modules(), []);
  const [polling, setPolling] = useState(false);
  const { data: job, reload } = useApi(
    async () => {
      const j = await api.enrichment.bulkStatus();
      setPolling((was) => {
        if (was && !j.running) onFinished();
        return j.running;
      });
      return j;
    },
    [],
    { pollMs: polling ? 2000 : undefined }
  );
  const options = (modules ?? []).filter((m) => m.target === "selector" && m.kinds.includes(kind) && m.opsec !== "ACTIVE" && m.enabled);
  const [module, setModule] = useState("");
  const chosen = options.find((m) => m.name === module) ?? options[0];
  if (!chosen) return null;
  const labels = Object.fromEntries(options.map((m) => [m.name, `${m.label} (${m.opsec === "LOCAL" ? "yerel" : "pasif"})`]));
  const jobLabel = modules?.find((m) => m.name === job?.module)?.label ?? job?.module;
  const tally = job && `${jobLabel}: ${fmtInt(job.done)}/${fmtInt(job.total)}${job.failed ? `, ${fmtInt(job.failed)} hata` : ""}`;

  async function act(run: () => Promise<unknown>, fallback: string) {
    try {
      await run();
      setPolling(true);
      reload();
    } catch (err) {
      toast(errText(err, fallback), "error");
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-line pt-3">
      <span className="text-text-secondary">Bütün {KIND_LABELS[kind]} kayıtlarını şuna sor:</span>
      <Select value={chosen.name} items={labels} onValueChange={(v) => v && setModule(v)}>
        <SelectTrigger aria-label="Sorulacak modül" className="w-60">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((m) => (
            <SelectItem key={m.name} value={m.name}>
              {labels[m.name]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {job?.running ? (
        <>
          <span role="status" className="text-text-secondary tabular-nums">
            {tally}
          </span>
          <Button size="sm" variant="outline" onClick={() => act(api.enrichment.cancelBulk, "Toplu iş durdurulamadı.")}>
            Durdur
          </Button>
        </>
      ) : (
        <Button size="sm" variant="outline" onClick={() => act(() => api.enrichment.bulk(chosen.name, kind), "Toplu iş başlatılamadı.")}>
          Yalnız sorulmamışları sor
        </Button>
      )}
      {!job?.running && job?.finished_at && (
        <span className="text-sm text-text-tertiary">
          Son toplu iş, {tally}
          {job.failed && job.last_error ? `: ${job.last_error}` : ""}
        </span>
      )}
    </div>
  );
}

/** Listeyi aynı süzgeçle dışa aktarır. STIX 2.1 paketi MISP ve OpenCTI'ye doğrudan girer; çıkarılmış
 * seçiciler hiçbir dosyada yer almaz. */
function ExportLinks({ kind, q, kevOnly }: { kind: string; q: string; kevOnly: boolean }) {
  const qs = new URLSearchParams();
  if (kind) qs.set("kind", kind);
  if (q) qs.set("q", q);
  if (kevOnly) qs.set("flag", "kev");
  const href = (format: string) => `${API_BASE}/selectors/export?${qs}${qs.size ? "&" : ""}format=${format}`;
  return (
    <span className="flex items-center gap-3 text-text-secondary sm:ml-auto">
      Dışa aktar
      <a href={href("csv")} className="link">
        CSV
      </a>
      <a href={href("stix")} className="link">
        STIX 2.1
      </a>
    </span>
  );
}

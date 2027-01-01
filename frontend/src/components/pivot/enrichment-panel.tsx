"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { api } from "@/lib/api";
import { errText, fmtDateTime, fmtInt, fmtRelative } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { relationLabel, type EnrichmentModule, type EnrichmentRun, type SelectorKind } from "@/lib/types-pivot";
import { OpsecBadge } from "@/components/pivot/opsec-badge";
import { RunSummary } from "@/components/pivot/run-summary";
import { SelectorChip } from "@/components/pivot/selector-chip";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

type Start = (m: EnrichmentModule, opts?: { force?: boolean; confirm_active?: boolean }) => void;

/** Bir seçicinin ya da `entity:<id>` hedefinin dış kaynaklara sorulması. Koşular arka planda yürür,
 * biri sürerken panel iki saniyede bir yoklar. Hedefe dokunan modül onay ister ve toplu koşuya girmez;
 * saklı cevap kendiliğinden yenilenmez. */
export function EnrichmentPanel({
  targetId,
  onPivotsChanged,
  onSuggest,
}: {
  targetId: string;
  onPivotsChanged?: () => void;
  onSuggest?: (kind: string, value: string) => void;
}) {
  const toast = useToast();
  const [polling, setPolling] = useState(false);
  const [starting, setStarting] = useState(false);
  const wasRunning = useRef(false);
  const { data, error, loading, reload } = useApi(
    async () => {
      const mods = await api.enrichment.forTarget(targetId);
      const running = mods.some((m) => m.last_run?.status === "RUNNING");
      // Koşu bitince bağlantılar değişmiş olabilir, üst sayfa tazelensin.
      if (wasRunning.current && !running) onPivotsChanged?.();
      wasRunning.current = running;
      setPolling(running);
      return mods;
    },
    [targetId],
    { pollMs: polling ? 2000 : undefined }
  );

  const start: Start = async (mod, opts) => {
    try {
      const run = await api.enrichment.run(mod.name, targetId, opts);
      if (run.cached) toast(`${mod.label}: saklanan cevap gösteriliyor (${fmtRelative(run.finished_at)}).`);
      wasRunning.current = true;
      setPolling(true);
      reload();
    } catch (err) {
      toast(errText(err, `${mod.label} başlatılamadı.`), "error");
    }
  };

  const batch = (data ?? []).filter((m) => m.enabled && m.opsec !== "ACTIVE" && m.last_run?.status !== "RUNNING");

  async function runAll() {
    setStarting(true);
    const failed: string[] = [];
    for (const m of batch) {
      try {
        await api.enrichment.run(m.name, targetId);
      } catch {
        failed.push(m.label);
      }
    }
    setStarting(false);
    const ok = batch.length - failed.length;
    toast(failed.length ? `${fmtInt(ok)} modül başladı. Başlatılamayan: ${failed.join(", ")}.` : `${fmtInt(ok)} modül başladı.`, failed.length ? "error" : "success");
    wasRunning.current = true;
    setPolling(true);
    reload();
  }

  if (loading && !data) return <SkeletonRows count={4} />;
  if (error && !data) return <ErrorState error={error} onRetry={reload} />;
  if (!data?.length) return <EmptyState title="Bu tür için modül yok" description="Dış araç bağlantılarıyla elle bakabilirsin." />;
  const done = data.filter((m) => m.last_run?.status === "DONE").length;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
        <p className="text-text-secondary" aria-live="polite">
          {fmtInt(data.length)} modülden {fmtInt(done)} tanesi cevap verdi{polling ? ", bir koşu sürüyor" : ""}.
        </p>
        {batch.length > 0 && (
          <Button size="sm" variant="outline" onClick={runAll} disabled={starting}>
            {starting ? "Başlatılıyor…" : "Hedefe dokunmayanların hepsini çalıştır"}
          </Button>
        )}
      </div>
      <ul className="divide-y divide-line">
        {data.map((mod) => (
          <ModuleRow key={mod.name} mod={mod} onStart={start} onPivotsChanged={onPivotsChanged} onSuggest={onSuggest} />
        ))}
      </ul>
    </div>
  );
}

function ModuleRow({ mod, onStart, onPivotsChanged, onSuggest }: { mod: EnrichmentModule; onStart: Start; onPivotsChanged?: () => void; onSuggest?: (kind: string, value: string) => void }) {
  const run = mod.last_run ?? null;
  const running = run?.status === "RUNNING";
  const finished = !!run && !running;
  const [open, setOpen] = useState(run?.status === "DONE");

  return (
    <li className="py-3">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 flex-1 basis-64">
          <div className="flex flex-wrap items-center gap-x-3 wrap-anywhere">
            {finished ? (
              <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="-ml-1 inline-flex min-h-6 items-center gap-1 text-left font-medium">
                <ChevronRight aria-hidden className={cn("size-3.5 text-text-tertiary transition-transform", open && "rotate-90")} />
                {mod.label}
              </button>
            ) : (
              <span className="font-medium">{mod.label}</span>
            )}
            <OpsecBadge opsec={mod.opsec} title={mod.opsec_note} />
          </div>
          <p className="mt-0.5 text-sm leading-relaxed text-pretty text-text-secondary">{mod.description}</p>
          <p className="mt-0.5 text-sm text-text-tertiary">
            {mod.provider}
            {finished && (
              <>
                {", "}
                <span className={run.status === "FAILED" ? "text-priority-critical-text" : undefined}>
                  {run.status === "FAILED" ? "cevap alınamadı" : "cevap verdi"}, {fmtRelative(run.finished_at)}
                </span>
                {!!run.pivots?.length && `, ${fmtInt(run.pivots.length)} bağlantı`}
              </>
            )}
          </p>
        </div>
        {!mod.enabled ? (
          <Link href="/enrichment" className="link text-sm text-text-secondary">
            Kapalı, ayarlardan aç
          </Link>
        ) : running ? (
          <span role="status" className="text-sm text-text-secondary">
            Çalışıyor…
          </span>
        ) : mod.opsec === "ACTIVE" ? (
          <ConfirmButton confirmLabel="Hedefin sunucusuna istek gidecek." confirmAction="İsteği gönder" onConfirm={() => onStart(mod, { confirm_active: true, force: !!run })}>
            {run ? "Yeniden sor" : "Çalıştır"}
          </ConfirmButton>
        ) : (
          <Button size="sm" variant={run ? "ghost" : "outline"} onClick={() => onStart(mod, run ? { force: true } : undefined)}>
            {run ? "Yeniden sor" : "Çalıştır"}
          </Button>
        )}
      </div>
      {open && finished && (
        <div className="mt-3 flex flex-col gap-4 rounded-xl bg-well/60 p-4">
          <RunSummary run={run} onSuggest={onSuggest} />
          {!!run.pivots?.length && (
            <div>
              <h4 className="field-label mb-1.5">Bu cevaptan çıkan bağlantılar</h4>
              <dl className="flex flex-col gap-3">
                {groupPivots(run).map(([label, items]) => (
                  <div key={label}>
                    <dt className="mb-1 text-sm text-text-tertiary">{label}</dt>
                    <dd className="flex flex-wrap gap-1.5">
                      {items.map((p) => (
                        <SelectorChip key={p.id} id={p.id} kind={p.id.split(":")[0] as SelectorKind} value={p.value} />
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
              {run.pivots.length > 40 && <p className="mt-1.5 text-sm text-text-tertiary">İlk 40 tanesi gösteriliyor, toplam {fmtInt(run.pivots.length)}.</p>}
            </div>
          )}
          <RunFooter run={run} onConverted={onPivotsChanged} />
        </div>
      )}
    </li>
  );
}

/** Yanıttan çıkan bağlantılar ilişkiye göre: ad bir kez yazılır, değerler altında durur. */
function groupPivots(run: EnrichmentRun) {
  const groups = new Map<string, { id: string; value: string }[]>();
  for (const p of (run.pivots ?? []).slice(0, 40)) {
    const inbound = p.to_id === run.target_id;
    const label = relationLabel(p.relation, inbound ? "in" : "out");
    groups.set(label, [...(groups.get(label) ?? []), inbound ? { id: p.from_id, value: p.from_value } : { id: p.to_id, value: p.to_value }]);
  }
  return [...groups];
}

export function RunFooter({ run, onConverted }: { run: EnrichmentRun; onConverted?: () => void }) {
  const toast = useToast();
  const [raw, setRaw] = useState<{ integrity_ok: boolean; record: Record<string, unknown> } | null>(null);
  const [busy, setBusy] = useState(false);
  const [converted, setConverted] = useState(false);

  async function toggleRaw() {
    if (raw) return setRaw(null);
    try {
      setRaw(await api.enrichment.raw(run.id));
    } catch (err) {
      toast(errText(err, "Ham kayıt okunamadı."), "error");
    }
  }

  async function toObservation() {
    setBusy(true);
    try {
      await api.enrichment.toObservation(run.id);
      setConverted(true);
      toast("Cevap gözlem oldu, terfi kuyruğunda bekliyor.", "success");
      onConverted?.();
    } catch (err) {
      toast(errText(err, "Gözleme çevrilemedi."), "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-tertiary">
        <span>{fmtDateTime(run.finished_at ?? run.started_at)}</span>
        {run.raw_sha256 && (
          <span className="font-mono text-xs" title={`Ham yanıt dosyasının SHA-256 özeti: ${run.raw_sha256}`}>
            sha256 {run.raw_sha256.slice(0, 16)}
          </span>
        )}
        <Button size="xs" variant="ghost" aria-expanded={!!raw} onClick={toggleRaw}>
          {raw ? "Ham kaydı gizle" : "Ham kayıt"}
        </Button>
        {run.status === "DONE" && (
          <Button size="xs" variant="ghost" onClick={toObservation} disabled={busy || converted}>
            {converted ? "Gözleme çevrildi" : "Gözleme çevir"}
          </Button>
        )}
      </div>
      {raw && (
        <>
          <p className={cn("text-sm", raw.integrity_ok ? "text-text-secondary" : "text-priority-critical-text")}>
            {raw.integrity_ok ? "Dosya koşudan beri değişmemiş." : "Dosya koşudan sonra değişmiş, bu kayda güvenme."}
          </p>
          <pre tabIndex={0} aria-label="Ham kayıt" className="untrusted max-h-80 overflow-auto rounded-lg p-3 font-mono text-xs leading-relaxed text-text-secondary">
            {JSON.stringify(raw.record, null, 2)}
          </pre>
        </>
      )}
    </div>
  );
}

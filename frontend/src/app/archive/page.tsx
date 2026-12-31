"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { errText, fmtDate, fmtInt, fmtPercent, hostOf } from "@/lib/format";
import type { ArchiveRecord, ArchiveStatus } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { Page, PageHeader } from "@/components/desk/page";
import { useBasis } from "@/lib/basis";
import { Savak } from "@/components/havza/savak";
import { Puan } from "@/components/provenance/confidence";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Choices } from "@/components/ui/choice";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";

type Filter = "all" | ArchiveStatus;
const STEP = 100;

/** Renk yalnız dikkat isteyen durumdadır: "yerinde" bir güven derecesi değildir, güvenin rengini
 * taşımaz. Değişmiş ve erişilemeyen kaynak ayrı ağırlıktadır: ilkinde kaynak yaşıyor, ikincisinde yok. */
const STATUS: Record<ArchiveStatus, { label: string; cls: string }> = {
  DOGRULANDI: { label: "Kaynak yerinde", cls: "text-foreground" },
  DEGISMIS: { label: "Kaynak değişmiş", cls: "text-priority-high-text" },
  ERISILEMEDI: { label: "Kaynağa erişilemedi", cls: "text-priority-critical-text" },
  ARSIVLENDI: { label: "Bakılmadı", cls: "text-text-secondary" },
};

/** Kaynak arşivi. Arşiv kaynağın o cümleyi söylediğinin kaydıdır; canlı sayfaya karşı doğrulanana
 * kadar güven puanına girmez. */
export default function ArchivePage() {
  const toast = useToast();
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [limit, setLimit] = useState(STEP);
  const [busy, setBusy] = useState<"create" | "verify" | null>(null);
  const { data, error, loading, reload } = useApi(() => api.archive.list(), []);
  const { data: pending, reload: reloadPending } = useApi(() => api.archive.pending(), []);

  const all = useMemo(() => data ?? [], [data]);
  const count = (s: ArchiveStatus) => all.filter((r) => r.archive_status === s).length;
  const matching = useMemo(() => (filter === "all" ? all : all.filter((r) => r.archive_status === filter)), [all, filter]);
  const rows = matching.slice(0, limit);
  // Ekranda olmayan kayıt seçili sayılmaz: görünmeyene toplu işlem yapılmaz.
  const visible = new Set(rows.map((r) => r.claim_id));
  const picked = selected.filter((id) => visible.has(id));
  const target = picked.length ? picked : rows.map((r) => r.claim_id);
  const missing = pending?.length ?? 0;
  const broken = count("DEGISMIS") + count("ERISILEMEDI");

  async function act(kind: "create" | "verify", run: () => Promise<string>, fallback: string) {
    setBusy(kind);
    try {
      toast(await run(), "success");
      reload();
      reloadPending();
    } catch (err) {
      toast(errText(err, fallback), "error");
    } finally {
      setBusy(null);
    }
  }

  const create = () =>
    act(
      "create",
      async () => {
        const r = await api.archive.create();
        return `${fmtInt(r.created)} arşiv kopyası oluşturuldu${r.skipped ? `, ${fmtInt(r.skipped)} iddia atlandı` : ""}.`;
      },
      "Arşiv kopyaları oluşturulamadı."
    );
  const verify = () =>
    act(
      "verify",
      async () => {
        const r = await api.archive.verify(target);
        setSelected([]);
        return `${fmtInt(r.checked)} kaynağa bakıldı: ${fmtInt(r.verified)} yerinde, ${fmtInt(r.changed)} değişmiş, ${fmtInt(r.unreachable)} erişilemedi.${r.state_changes ? ` ${fmtInt(r.state_changes)} iddianın durumu değişti.` : ""}`;
      },
      "Kaynaklara bakılamadı."
    );

  return (
    <Page>
      <PageHeader
        title={
          !data ? "Kaynak Arşivi" : !all.length ? "Arşivde kaynak yok" : broken ? `${fmtInt(broken)} kaynak değişmiş ya da kapanmış` : `${fmtInt(all.length)} kaynağın kopyası duruyor`
        }
        lead={
          data
            ? `Her iddia dayandığı metnin kopyasıyla saklanır, kaynak sayfa silinse de elde kalır. ${fmtInt(all.length)} kopyanın ${fmtInt(all.filter((r) => r.scored).length)} tanesi canlı sayfayla karşılaştırılıp doğrulandığı için güven puanına giriyor.`
            : undefined
        }
        actions={
          <>
            {missing > 0 && (
              <Button variant="outline" onClick={create} disabled={!!busy}>
                {busy === "create" ? "Oluşturuluyor…" : `${fmtInt(missing)} eksik kopyayı oluştur`}
              </Button>
            )}
            <Button onClick={verify} disabled={!!busy || !target.length}>
              {busy === "verify" ? "Kaynaklara bakılıyor…" : picked.length ? `Seçili ${fmtInt(picked.length)} kaynağa bak` : `Görünen ${fmtInt(target.length)} kaynağa bak`}
            </Button>
          </>
        }
      />
      <div>
        <Choices
          label="Arşiv durumu"
          value={filter}
          onChange={(v) => {
            setFilter(v);
            setLimit(STEP);
          }}
          options={[{ value: "all" as Filter, label: "Hepsi", count: all.length }, ...(Object.keys(STATUS) as ArchiveStatus[]).map((s) => ({ value: s as Filter, label: STATUS[s].label, count: count(s) }))]}
        />
        <p className="mt-2 text-sm text-text-tertiary">Bakmak her kaynağın sayfasını yeniden indirir. Onlarca kayıtta dakikalar sürebilir.</p>
      </div>
      {error && <ErrorState error={error} onRetry={reload} />}
      {loading && !data && <SkeletonRows count={6} />}
      {data && !rows.length && <EmptyState title="Bu durumda arşiv yok" description="Kopyalar iddia oluşturulurken kendiliğinden alınır." />}
      {rows.length > 0 && (
        <ul className="-mt-4 divide-y divide-line">
          {rows.map((r) => (
            <Row key={r.evidence_id} r={r} selected={picked.includes(r.claim_id)} onToggle={(on) => setSelected((s) => (on ? [...s, r.claim_id] : s.filter((id) => id !== r.claim_id)))} />
          ))}
        </ul>
      )}
      {matching.length > rows.length && (
        <Button variant="outline" className="self-start" onClick={() => setLimit((l) => l + STEP)}>
          Daha fazla göster ({fmtInt(matching.length - rows.length)} kaldı)
        </Button>
      )}
    </Page>
  );
}

function Row({ r, selected, onToggle }: { r: ArchiveRecord; selected: boolean; onToggle: (on: boolean) => void }) {
  const st = STATUS[r.archive_status];
  const basis = useBasis(r.claim_confidence != null ? [{ id: r.claim_id, confidence: r.claim_confidence }] : []);
  return (
    <li className="flex items-start gap-3 py-4">
      <Checkbox className="mt-0.5" checked={selected} onCheckedChange={onToggle} aria-label={`${r.claim_headline ?? "Kaydı"} seç`} />
      {r.claim_state && r.claim_confidence != null && (
        <Savak confidence={r.claim_confidence} basis={basis.get(r.claim_id)} contradicted={r.claim_state === "CONTRADICTED"} className="h-16 w-6" />
      )}
      <div className="grid min-w-0 flex-1 gap-x-8 gap-y-2 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="min-w-0">
          <Link href={`/claims/view?id=${r.claim_id}`} className="font-medium text-pretty hover:underline">
            {r.claim_headline || "Başlıksız iddia"}
          </Link>
          <p className="mt-0.5 text-pretty text-text-secondary">{r.archive_note ?? r.archive_status_label}</p>
          <p className="mt-1.5 flex flex-wrap items-baseline gap-x-4 gap-y-0.5 text-sm text-text-tertiary">
            <a className="link" href={api.evidence.textUrl(r.evidence_id)} target="_blank" rel="noopener noreferrer">
              Arşivdeki metin
            </a>
            {r.archive_url && (
              <a className="link" href={r.archive_url} target="_blank" rel="noopener noreferrer nofollow">
                {hostOf(r.archive_url)}
              </a>
            )}
            {r.archive_match != null && <span>{fmtPercent(r.archive_match)} eşleşme</span>}
            {r.archive_checked_at && <span>{fmtDate(r.archive_checked_at)} bakıldı</span>}
            {r.content_hash && (
              <span className="font-mono text-xs" title={`SHA-256: ${r.content_hash}`}>
                {r.content_hash.slice(0, 12)}
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 self-start lg:flex-col lg:items-end">
          <span className={cn("font-display font-medium", st.cls)}>
            {st.label}
            {r.scored && <span className="font-normal text-text-secondary">, puana giriyor</span>}
          </span>
          {r.claim_state && r.claim_confidence != null && <Puan state={r.claim_state} confidence={r.claim_confidence} className="max-lg:order-first max-lg:flex-row max-lg:items-baseline max-lg:gap-2" />}
        </div>
      </div>
    </li>
  );
}

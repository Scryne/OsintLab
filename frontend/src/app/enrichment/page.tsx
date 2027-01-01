"use client";

import { useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { errText, fmtDateTime, fmtInt, fmtRelative } from "@/lib/format";
import { selectorHref, type EnrichmentModule, type EnrichmentRun } from "@/lib/types-pivot";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { Page, PageHeader, Section } from "@/components/desk/page";
import { Table, Td, Th } from "@/components/desk/table";
import { OpsecBadge } from "@/components/pivot/opsec-badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";

const size = (bytes?: number) =>
  !bytes ? "–" : bytes >= 1_000_000 ? `${(bytes / 1_000_000).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} MB` : `${fmtInt(Math.max(1, Math.round(bytes / 1000)))} KB`;
const cache = (hours: number) => (hours >= 24 && hours % 24 === 0 ? `${hours / 24} gün` : hours >= 1 ? `${fmtInt(hours)} saat` : `${Math.round(hours * 60)} dakika`);
const targets = (m: EnrichmentModule) => (m.target === "entity" ? "Varlık" : m.target === "claim" ? "İddia" : m.kind_labels.join(", "));

/** Zenginleştirme ayarları. Her modül üçüncü bir tarafa neyle ilgilendiğini söyler; hangisinin açık olduğu,
 * nereye gittiği ve ne sorulduğu burada tek yerde görünür. */
export default function EnrichmentPage() {
  const { data, error, loading, reload } = useApi(() => api.enrichment.modules(), []);
  const on = (data ?? []).filter((m) => m.enabled);
  const active = on.filter((m) => m.opsec === "ACTIVE").length;
  return (
    <Page>
      <PageHeader
        title={!data ? "Zenginleştirme" : `${fmtInt(data.length)} modülün ${fmtInt(on.length)} tanesi açık${active ? `, ${fmtInt(active)} tanesi hedefe istek atıyor` : ", hiçbiri hedefe istek atmıyor"}`}
        lead="Pasif modül üçüncü bir veritabanına sorar: hedef görmez, sorduğun servis görür. Aktif modül hedefin kendi sunucusuna istek atar ve sen açana kadar kapalıdır. Her yanıt SHA-256 özetiyle saklanır."
      />
      <Section title="Modüller" count={data?.length ?? null}>
        {loading && !data && <SkeletonRows count={6} />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {data && <Modules rows={data} reload={reload} />}
      </Section>
      <Datasets />
      <RecentRuns />
    </Page>
  );
}

function Modules({ rows, reload }: { rows: EnrichmentModule[]; reload: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  async function act(name: string, run: () => Promise<unknown>, fallback: string) {
    setBusy(name);
    try {
      await run();
      reload();
    } catch (err) {
      toast(errText(err, fallback), "error");
    } finally {
      setBusy(null);
    }
  }
  return (
    <Table caption="Zenginleştirme modülleri" className="-mt-3">
      <thead>
        <tr>
          <Th>Açık</Th>
          <Th>Modül</Th>
          <Th>Neyi sorar</Th>
          <Th>Görünürlük</Th>
          <Th>Nereye gider</Th>
          <Th num>Yanıtı saklar</Th>
        </tr>
      </thead>
      <tbody>
        {rows.map((m) => (
          <tr key={m.name}>
            <Td>
              <Checkbox
                checked={m.enabled}
                onCheckedChange={(v) => act(m.name, () => api.enrichment.toggle(m.name, v), "Modül değiştirilemedi.")}
                aria-label={`${m.label} modülünü ${m.enabled ? "kapat" : "aç"}`}
                className="mt-0.5"
              />
            </Td>
            <Td className="min-w-72">
              <span className={cn("font-medium", !m.enabled && "text-text-secondary")}>{m.label}</span>
              {m.docs_url && (
                <a href={m.docs_url} target="_blank" rel="noopener noreferrer" className="link ml-3 text-sm" aria-label={`${m.provider}, ${m.label} belgesi`}>
                  {m.provider}
                </a>
              )}
              {!m.docs_url && <span className="ml-3 text-sm text-text-tertiary">{m.provider}</span>}
              <span className="mt-0.5 block max-w-lg text-sm leading-relaxed text-pretty text-text-secondary">{m.description}</span>
              {m.terms_note && <span className="mt-0.5 block max-w-lg text-sm leading-relaxed text-pretty text-text-tertiary">Kullanım koşulu: {m.terms_note}</span>}
              {m.target === "entity" && m.enabled && m.opsec !== "ACTIVE" && (
                <Button
                  size="xs"
                  variant="outline"
                  className="mt-2"
                  disabled={busy === m.name}
                  onClick={() =>
                    act(
                      m.name,
                      async () => {
                        await api.enrichment.bulk(m.name, "entity");
                        toast(`${m.label} sorulmamış varlıklar için arka planda çalışıyor.`, "success");
                      },
                      "Toplu iş başlatılamadı."
                    )
                  }
                >
                  Bütün varlıklara sor
                </Button>
              )}
            </Td>
            <Td ad="Neyi sorar" className="min-w-36 text-text-secondary">{targets(m)}</Td>
            <Td ad="Görünürlük">
              <OpsecBadge opsec={m.opsec} title={m.opsec_note} />
            </Td>
            <Td ad="Nereye gider" className="min-w-40 font-mono text-xs leading-5 wrap-anywhere text-text-secondary">
              {m.hosts.length ? m.hosts.join(", ") : <span className="font-sans text-base">{m.opsec === "LOCAL" ? "Dışarı çıkmaz" : "Hedefin sunucusu"}</span>}
            </Td>
            <Td ad="Yanıtı saklar" num className="text-text-secondary">
              {cache(m.cache_hours)}
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function Datasets() {
  const toast = useToast();
  const [polling, setPolling] = useState(false);
  const { data, error, loading, reload } = useApi(
    async () => {
      const rows = await api.enrichment.datasets();
      setPolling(rows.some((r) => r.downloading));
      return rows;
    },
    [],
    { pollMs: polling ? 2000 : undefined }
  );

  async function download(name: string) {
    try {
      await api.enrichment.downloadDataset(name);
      setPolling(true);
      reload();
    } catch (err) {
      toast(errText(err, "Liste indirilemedi."), "error");
    }
  }

  return (
    <Section title="Yerel listeler" count={data?.length ?? null} hint="Bir kez indirilir ve bu bilgisayarda aranır. “Bu açık sömürülüyor mu” ya da “bu kurum yaptırım listesinde mi” sorusu hiçbir servise gitmez.">
      {loading && !data && <SkeletonRows count={3} />}
      {error && <ErrorState error={error} onRetry={reload} />}
      <ul className="divide-y divide-line border-t border-line">
        {data?.map((d) => (
          <li key={d.name} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3">
            <div className="min-w-0">
              <p>
                <span className="font-medium">{d.label}</span>
                <span className="ml-3 text-sm text-text-tertiary">
                  {d.provider}, {d.license}
                </span>
              </p>
              <p className="mt-0.5 text-sm text-text-secondary tabular-nums">
                {d.downloaded ? (
                  <>
                    {fmtInt(d.records)} kayıt, {size(d.bytes)}, {fmtDateTime(d.downloaded_at)} indirildi
                    {d.stale && <span className="text-priority-medium-text">. Eskimiş, yenile</span>}
                  </>
                ) : (
                  "Henüz indirilmedi. İlgili modül ilk çalıştığında kendisi indirir."
                )}
              </p>
              {d.last_error && <p className="mt-0.5 text-sm text-priority-critical-text">{d.last_error}</p>}
            </div>
            <Button size="sm" variant="outline" onClick={() => download(d.name)} disabled={d.downloading} aria-label={`${d.label}: ${d.downloaded ? "Yenile" : "İndir"}`}>
              {d.downloading ? "İndiriliyor…" : d.downloaded ? "Yenile" : "İndir"}
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  );
}

const RUN_STATUS: Record<EnrichmentRun["status"], { label: string; cls: string }> = {
  DONE: { label: "Tamamlandı", cls: "text-text-secondary" },
  FAILED: { label: "Başarısız", cls: "text-priority-critical-text" },
  RUNNING: { label: "Çalışıyor", cls: "text-foreground" },
};

function runTarget(r: EnrichmentRun) {
  if (r.target_type === "claim") return { href: `/claims/view?id=${r.target_id.replace(/^claim:/, "")}`, label: "Bir iddia", mono: false };
  if (r.target_type === "entity") return { href: `/entities/${r.target_id.replace(/^entity:/, "")}`, label: "Bir varlık", mono: false };
  return { href: selectorHref(r.target_id), label: r.target_id.slice(r.target_id.indexOf(":") + 1), mono: true };
}

function RecentRuns() {
  const { data, error, loading, reload } = useApi(() => api.enrichment.recent(60), []);
  return (
    <Section title="Son sorgular" count={data?.length ?? null}>
      {loading && !data && <SkeletonRows count={4} />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data?.length === 0 && <EmptyState title="Henüz sorgu yok" description="Bir seçicinin sayfasındaki Zenginleştirme sekmesinden bir modül çalıştır." />}
      {!!data?.length && (
        <Table caption="Son sorgular" className="-mt-3">
          <thead>
            <tr>
              <Th>Modül</Th>
              <Th>Neyi sordu</Th>
              <Th>Görünürlük</Th>
              <Th>Sonuç</Th>
              <Th num>Zaman</Th>
            </tr>
          </thead>
          <tbody>
            {data.map((r) => {
              const t = runTarget(r);
              return (
                <tr key={r.id}>
                  <Td>{r.module_label}</Td>
                  <Td ad="Neyi sordu" className="max-w-sm min-w-48">
                    <Link href={t.href} className={cn("break-all hover:underline", t.mono && "font-mono text-xs")}>
                      {t.label}
                    </Link>
                  </Td>
                  <Td ad="Görünürlük">
                    <OpsecBadge opsec={r.opsec} />
                  </Td>
                  <Td ad="Sonuç" className={RUN_STATUS[r.status].cls}>
                    {RUN_STATUS[r.status].label}
                    {r.error && <span className="mt-0.5 block max-w-sm text-sm">{r.error}</span>}
                  </Td>
                  <Td ad="Zaman" num className="text-text-secondary">
                    <time dateTime={r.started_at} title={fmtDateTime(r.started_at)}>
                      {fmtRelative(r.started_at)}
                    </time>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </Section>
  );
}

"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { X } from "lucide-react";
import { api } from "@/lib/api";
import { errText, fmtInt, fmtRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Akis } from "@/components/havza/akis";
import type { CollectorFetchResult } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { Columns, Page, PageHeader, Section } from "@/components/desk/page";
import { Field } from "@/components/forms/form-dialog";
import { ModeSelect, ScanSchedules, type CollectorMode } from "@/components/forms/scan-schedules";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";

export default function CollectorsPage() {
  const allowlist = useApi(() => api.collectors.allowlist(), []);
  const hosts = allowlist.data?.hostnames ?? [];
  return (
    <Page>
      <PageHeader
        title="Toplayıcılar"
        lead="Yalnızca izin verdiğin sitelere bakılır ve her sitenin robots.txt kurallarına uyulur. Toplanan her öğe gözlem olarak kuyruğa düşer, kendiliğinden iddiaya dönüşmez."
      />
      <Columns
        main={
          <>
            <KuyrukBeslemesi hosts={allowlist.data ? hosts : null} />
            <ScanSchedules />
          </>
        }
        side={
          <>
            <Section title="Bir kez çek">
              <FetchForm noHosts={!!allowlist.data && hosts.length === 0} />
            </Section>
            <Allowlist {...allowlist} hosts={hosts} />
          </>
        }
      />
    </Page>
  );
}

const EN_COK = 8;

/** Bekleyen gözlemler hangi siteden geldi. Kolun kalınlığı o sitenin kuyruktaki payı; izin listesindeki
 * ama kuyruğa bir şey getirmemiş site kolsuz durur. */
function KuyrukBeslemesi({ hosts }: { hosts: string[] | null }) {
  const root = useRef<HTMLDivElement>(null);
  const queue = useApi(() => api.observations.queue({ view: "shortlist", limit: 1 }), []);
  const stats = queue.data?.stats;
  if (queue.error) return <ErrorState error={queue.error} onRetry={queue.reload} />;
  if (!stats || !hosts) return <SkeletonRows count={5} />;
  const buckets = stats.hosts;
  const shown = buckets.length > EN_COK + 1 ? buckets.slice(0, EN_COK) : buckets;
  const rest = buckets.slice(shown.length);
  const idle = hosts.filter((h) => !buckets.some((b) => b.host === h));
  const rows = [
    ...shown.map((b) => ({ key: b.host, name: b.host, n: b.count, high: b.high_signal, allowed: hosts.includes(b.host) })),
    ...(rest.length ? [{ key: "*", name: `${fmtInt(rest.length)} site daha`, n: rest.reduce((a, b) => a + b.count, 0), high: rest.reduce((a, b) => a + b.high_signal, 0), allowed: true }] : []),
  ];
  if (!rows.length && !idle.length) return null;
  const sum = Math.max(1, rows.reduce((a, r) => a + r.n, 0));
  const boy = Math.min(260, rows.length * 34);
  const w = (n: number) => (n / sum) * boy;
  let at = -boy / 2;
  const kollar = rows.map((r) => {
    const mid = at + w(r.n) / 2;
    at += w(r.n);
    return { from: `site/${r.key}`, to: "kuyruk", color: "var(--yatak)", w: Math.min(40, w(r.n)), wTo: w(r.n), dyTo: mid };
  });
  return (
    <Section title="Kuyruğu ne besliyor" hint="Karar bekleyen gözlemlerin geldiği siteler. Kol ne kadar kalınsa payı o kadar büyük.">
      <div ref={root} className="relative grid items-center gap-x-20 gap-y-5 sm:grid-cols-[minmax(0,1fr)_11rem] lg:gap-x-36">
        <ul>
          {rows.map((r) => (
            <li key={r.key} data-kol={`site/${r.key}`} className="flex min-h-11 items-center gap-4 py-1 sm:pr-4">
              <span className="min-w-0 flex-1">
                <span className={cn("block leading-tight wrap-anywhere", r.key !== "*" && "font-mono text-sm")}>{r.name}</span>
                {!r.allowed && <span className="text-sm text-text-tertiary">izin listesinde değil, taranmaz</span>}
              </span>
              <span className="shrink-0 text-right text-sm leading-tight text-text-tertiary tabular-nums">
                <span className="text-lg font-semibold text-foreground">{fmtInt(r.n)}</span>
                <span className="ml-2 inline-block w-20">{r.high ? `${fmtInt(r.high)} öne çıkan` : "eşik altı"}</span>
              </span>
            </li>
          ))}
        </ul>
        <Link href="/observations/queue" data-kol="kuyruk" className="tas flex flex-col justify-center rounded-xl p-5 hover:bg-[#ffffff1a] sm:min-h-(--boy)" style={{ "--boy": `${boy + 16}px` } as React.CSSProperties}>
          <span className="text-4xl leading-none font-medium tabular-nums">{fmtInt(stats.pending)}</span>
          <span className="mt-2 font-medium">karar bekliyor</span>
          <span className="text-sm text-text-tertiary tabular-nums">{fmtInt(stats.high_signal)} tanesi öne çıkan</span>
          {stats.oldest_pending_at && <span className="mt-2 text-sm text-text-tertiary">En eskisi {fmtRelative(stats.oldest_pending_at)}</span>}
        </Link>
        <Akis kap={root} kollar={kollar} className="max-sm:hidden" />
      </div>
      {idle.length > 0 && (
        <p className="mt-4 text-sm leading-relaxed text-pretty text-text-secondary">
          İzin verilen ama kuyrukta bekleyen gözlemi olmayan: <span className="wrap-anywhere">{idle.slice(0, 6).join(", ")}</span>
          {idle.length > 6 && ` ve ${fmtInt(idle.length - 6)} site daha`}.
        </p>
      )}
    </Section>
  );
}

function Allowlist({ hosts, data, error, loading, reload }: { hosts: string[]; data: unknown; error: Error | null; loading: boolean; reload: () => void }) {
  const toast = useToast();
  const [hostname, setHostname] = useState("");
  const [adding, setAdding] = useState(false);

  async function add(host: string) {
    await api.collectors.addAllowlist(host);
    reload();
  }
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const host = hostname.trim();
    if (!host || adding) return;
    setAdding(true);
    try {
      await add(host);
      setHostname("");
      toast(`${host} izin listesine eklendi.`, "success");
    } catch (err) {
      toast(errText(err, "Site eklenemedi."), "error");
    } finally {
      setAdding(false);
    }
  }
  async function remove(host: string) {
    try {
      await api.collectors.removeAllowlist(host);
      toast(`${host} izin listesinden çıkarıldı.`, "success", {
        action: { label: "Geri al", onClick: () => add(host).catch((err) => toast(errText(err, "Site geri eklenemedi."), "error")) },
      });
      reload();
    } catch (err) {
      toast(errText(err, "Site çıkarılamadı."), "error");
    }
  }

  return (
    <Section title="İzin verilen siteler" count={data ? hosts.length : null}>
      <form onSubmit={submit} className="flex gap-2">
        <Input value={hostname} onChange={(e) => setHostname(e.target.value)} placeholder="feeds.bbci.co.uk" aria-label="Eklenecek sunucu adı" autoCapitalize="none" spellCheck={false} />
        <Button type="submit" variant="outline" disabled={adding || !hostname.trim()}>
          Ekle
        </Button>
      </form>
      {loading && !data && <SkeletonRows count={3} className="mt-3" />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {!!data && hosts.length === 0 && <EmptyState title="İzin listesi boş" description="Listede olmayan bir adres taranmaz. Taramak istediğin sitenin sunucu adını ekle." />}
      <ul className="mt-2 divide-y divide-line">
        {hosts.map((h) => (
          <li key={h} className="flex items-center justify-between gap-2 py-1">
            <span className="min-w-0 font-mono text-xs break-all">{h}</span>
            <Button size="icon-sm" variant="ghost" onClick={() => remove(h)} aria-label={`${h} sitesini izin listesinden çıkar`}>
              <X aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function FetchForm({ noHosts }: { noHosts: boolean }) {
  const [url, setUrl] = useState("");
  const [mode, setMode] = useState<CollectorMode>("rss");
  const [limit, setLimit] = useState("50");
  const [sinceDays, setSinceDays] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CollectorFetchResult | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!url.trim() || busy) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      setResult(await api.collectors.fetch(url.trim(), mode, { limit: Number(limit) || 50, since_days: sinceDays.trim() ? Number(sinceDays) : null }));
    } catch (err) {
      setError(errText(err, "Adres taranamadı."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field id="cek-tur" label="Ne taranacak?">
        <ModeSelect id="cek-tur" value={mode} onChange={setMode} />
      </Field>
      <Field
        id="cek-adres"
        label={mode === "telegram" ? "Kanal" : "Adres"}
        hint={noHosts ? "Önce sitenin sunucu adını izin listesine ekle." : mode === "telegram" ? "Önizlemesi açık kanalların son 20 kadar mesajı okunur. İzin listesinde t.me olmalı." : undefined}
      >
        <Input id="cek-adres" value={url} onChange={(e) => setUrl(e.target.value)} placeholder={mode === "telegram" ? "@kanal" : "https://…"} spellCheck={false} />
      </Field>
      {mode !== "web" && (
        <div className="grid grid-cols-2 gap-3">
          <Field id="cek-sinir" label="En çok kaç öğe">
            <Input id="cek-sinir" type="number" min={1} max={500} value={limit} onChange={(e) => setLimit(e.target.value)} />
          </Field>
          <Field id="cek-gun" label="Son kaç gün">
            <Input id="cek-gun" type="number" min={1} value={sinceDays} onChange={(e) => setSinceDays(e.target.value)} placeholder="hepsi" />
          </Field>
        </div>
      )}
      <Button type="submit" variant="outline" disabled={busy || !url.trim()} className="self-start">
        {busy ? "Taranıyor…" : "Şimdi çek"}
      </Button>
      {error && (
        <p role="alert" className="leading-relaxed text-pretty text-priority-critical-text">
          {error}
        </p>
      )}
      {result && (
        <div role="status" className="tas rounded-lg px-4 py-3">
          <p>{result.observations_created ? `${fmtInt(result.observations_created)} yeni gözlem eklendi.` : "Yeni bir şey yok, hepsi zaten kayıtlıydı."}</p>
          <p className="mt-1 text-sm text-text-secondary">
            Adreste {fmtInt(result.items_available)} öğe vardı, {fmtInt(result.items_considered)} tanesine bakıldı
            {result.duplicates_skipped > 0 && `, ${fmtInt(result.duplicates_skipped)} kopya atlandı`}.
          </p>
          {result.observations_created > 0 && (
            <Link href="/observations/queue" className="link mt-1 inline-block">
              Kuyruğa git
            </Link>
          )}
        </div>
      )}
    </form>
  );
}

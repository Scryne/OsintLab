"use client";

import Link from "next/link";
import { useState } from "react";
import { X } from "lucide-react";
import { api } from "@/lib/api";
import { errText, fmtInt } from "@/lib/format";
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
        main={<ScanSchedules />}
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
        <div role="status" className="border-l-2 border-line-strong pl-3">
          <p>{result.observations_created ? `${fmtInt(result.observations_created)} yeni gözlem eklendi.` : "Yeni bir şey yok, hepsi zaten kayıtlıydı."}</p>
          <p className="mt-1 text-[0.8125rem] text-text-secondary">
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

"use client";

import { Suspense, useDeferredValue, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { errText, firstLine, fmtDateTime, fmtInt, fmtScore, hostOf, restLines } from "@/lib/format";
import type { Observation, ObservationStatus } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { useBasis } from "@/lib/basis";
import { cn } from "@/lib/utils";
import { Savak } from "@/components/havza/savak";
import { Page, PageHeader, RawText } from "@/components/desk/page";
import { PromoteDialog } from "@/app/observations/promote-dialog";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { InjectionWarning } from "@/components/provenance/injection-warning";
import { Button } from "@/components/ui/button";
import { Disclosure } from "@/components/ui/disclosure";
import { Input } from "@/components/ui/input";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { TabCount, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";

const STEP = 50;
const TABS: { key: ObservationStatus; label: string }[] = [
  { key: "all", label: "Tümü" },
  { key: "pending", label: "Bekliyor" },
  { key: "claimed", label: "İddiaya dönüştü" },
  { key: "dismissed", label: "Elendi" },
];

/** `useSearchParams` statik ön çizimi böldüğü için gövde Suspense içinde. */
export default function ObservationsPage() {
  return (
    <Suspense fallback={<Page><SkeletonRows /></Page>}>
      <Observations />
    </Suspense>
  );
}

function Observations() {
  const ids = useSearchParams().get("ids") ?? "";
  const [status, setStatus] = useState<ObservationStatus>("all");
  const [query, setQuery] = useState("");
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(STEP);
  const typed = useDeferredValue(query.trim());

  // Arama sunucuda bütün metinler üzerinde çalışır; her tuşta değil, yazma durunca sorulur.
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(typed);
      setLimit(STEP);
    }, 250);
    return () => clearTimeout(t);
  }, [typed]);

  const { data, error, loading, refreshing, reload } = useApi(() => api.observations.search({ status, q, ids, limit }), [status, q, ids, limit]);
  const count = ids ? ids.split(",").filter(Boolean).length : 0;

  return (
    <Page>
      <PageHeader
        title={!data ? "Gözlemler" : ids ? `${fmtInt(count)} gözlem seçili` : `${fmtInt(data.counts.all)} gözlem, ${fmtInt(data.counts.pending)} bekliyor`}
        lead={
          ids ? (
            <>
              Yalnız bir bağlantının gösterdiği kayıtlar listeleniyor.{" "}
              <Link href="/observations" className="link">
                Bütün gözlemleri göster
              </Link>
            </>
          ) : (
            "Toplanan her metin olduğu gibi burada kalır. İddiaya dönüşmesi senin kararındır."
          )
        }
        actions={
          <>
            <Button variant="outline" nativeButton={false} render={<Link href="/observations/queue" />}>
              Terfi kuyruğu
            </Button>
            <NewObservation onCreated={reload} />
          </>
        }
      />
      <Tabs
        value={status}
        onValueChange={(v) => {
          if (!v) return;
          setStatus(v as ObservationStatus);
          setLimit(STEP);
        }}
      >
        <TabsList aria-label="Gözlemin durumu">
          {TABS.map((t) => (
            <TabsTrigger key={t.key} value={t.key}>
              {t.label} <TabCount value={data?.counts[t.key]} />
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={status} className="mt-5">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Metinde ya da adreste ara" aria-label="Gözlemlerde ara" className="w-full sm:w-96" />
            <p role="status" className="text-sm text-text-tertiary tabular-nums">
              {q && data ? `${fmtInt(data.total)} kayıt eşleşti` : ""}
            </p>
          </div>
          {loading && !data && <SkeletonRows />}
          {error && <ErrorState error={error} onRetry={reload} />}
          {data?.total === 0 && (
            <EmptyState
              title={q ? "Eşleşen gözlem yok" : "Bu durumda gözlem yok"}
              description={q ? "Başka bir kelime dene." : "Toplayıcılardan bir site tara ya da elle bir gözlem ekle."}
              action={
                !q ? (
                  <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/collectors" />}>
                    Toplayıcılar
                  </Button>
                ) : undefined
              }
            />
          )}
          <ul className="mt-2 divide-y divide-line">
            {data?.items.map((o) => (
              <Row key={o.id} o={o} onChanged={reload} />
            ))}
          </ul>
          {data && data.total > data.items.length && (
            <Button variant="outline" className="mt-4" disabled={refreshing || limit >= 500} onClick={() => setLimit((n) => Math.min(500, n + STEP))}>
              {limit >= 500 ? "İlk 500 kayıt gösteriliyor, aramayla daralt" : `Daha fazla göster (${fmtInt(data.total - data.items.length)} kaldı)`}
            </Button>
          )}
        </TabsContent>
      </Tabs>
    </Page>
  );
}

function Row({ o, onChanged }: { o: Observation; onChanged: () => void }) {
  const title = firstLine(o.raw_content);
  const basis = useBasis(o.produced_claim_id ? [{ id: o.produced_claim_id, confidence: NaN }] : []);
  const claim = o.produced_claim_id ? basis.get(o.produced_claim_id) : undefined;
  const body = restLines(o.raw_content);
  const long = title.endsWith("…");
  const pages = o.from_evidence && (o.from_evidence.page_from === o.from_evidence.page_to ? `s. ${o.from_evidence.page_from}` : `s. ${o.from_evidence.page_from}–${o.from_evidence.page_to}`);
  return (
    <li className="satir-sanal flex items-start gap-4 py-4">
      {/* Boş savak: henüz iddia değil. Dolu savak: ürettiği iddianın bugünkü puanı. */}
      <Savak confidence={claim?.confidence ?? 0} basis={claim} className={cn("h-14 w-6", o.dismissed && "opacity-35")} />
      <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 flex-1 basis-80">
          <p className="leading-snug text-pretty wrap-anywhere">{title}</p>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-text-tertiary">
            <span>{fmtDateTime(o.observed_at ?? o.created_at)}</span>
            {o.source_url && (
              <a href={o.source_url} target="_blank" rel="noreferrer noopener" className="inline-block py-0.5 text-text-secondary hover:text-foreground hover:underline">
                {hostOf(o.source_url)}
              </a>
            )}
            {o.from_evidence && (
              <Link href={`/evidence?id=${encodeURIComponent(o.from_evidence.evidence_id)}`} className="inline-block py-0.5 text-text-secondary hover:text-foreground hover:underline">
                {o.from_evidence.file_name ?? "belge"}, {pages}
              </Link>
            )}
            {/* Tahmin edilmiş metin, terfi kararının verildiği yerde belli olmalı. */}
            {o.text_source === "ocr" && <span className="text-priority-medium-text">OCR ile okundu, belgenin aslıyla karşılaştır</span>}
            {o.dismissed && (
              <span>
                {fmtDateTime(o.dismissed_at)} tarihinde elendi{o.dismiss_reason ? `: ${o.dismiss_reason}` : ""}
              </span>
            )}
          </p>
        </div>
        {o.produced_claim_id ? (
          <span className="flex items-center gap-3 text-sm">
            {claim && <span className="text-lg font-medium tabular-nums">{fmtScore(claim.confidence)}</span>}
            <span className="text-text-tertiary">{o.promoted ? "eşiği geçti" : "eşiğin altında"}</span>
            <Button size="sm" variant="ghost" nativeButton={false} render={<Link href={`/claims/view?id=${encodeURIComponent(o.produced_claim_id)}`} />}>
              İddiayı aç
            </Button>
          </span>
        ) : (
          <span className="flex flex-wrap items-center gap-2">
            {o.dismissed && <Undismiss id={o.id} onDone={onChanged} />}
            {!o.promoted && <PromoteDialog observation={o} onPromoted={onChanged} />}
          </span>
        )}
      </div>
      {!!o.injection_hits.length && (
        <div className="mt-3">
          <InjectionWarning hits={o.injection_hits} />
        </div>
      )}
      {(body || long) && (
        <Disclosure label={`Metnin tamamı (${fmtInt(o.raw_content.length)} karakter)`} className="mt-1.5">
          <RawText className="max-h-[32rem] max-w-3xl overflow-y-auto">{long ? o.raw_content : body}</RawText>
        </Disclosure>
      )}
      </div>
    </li>
  );
}

function Undismiss({ id, onDone }: { id: string; onDone: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await api.observations.undismiss([id]);
          toast("Gözlem kuyruğa geri alındı.", "success");
          onDone();
        } catch (err) {
          toast(errText(err, "Geri alınamadı."), "error");
        } finally {
          setBusy(false);
        }
      }}
    >
      Kuyruğa geri al
    </Button>
  );
}

function NewObservation({ onCreated }: { onCreated: () => void }) {
  return (
    <FormDialog trigger={<Button>Yeni gözlem</Button>} title="Yeni gözlem" description="Bulduğun metni olduğu gibi yapıştır. Kuyruğa girer, iddia olması senin kararındır.">
      <NewObservationBody onCreated={onCreated} />
    </FormDialog>
  );
}

function NewObservationBody({ onCreated }: { onCreated: () => void }) {
  const toast = useToast();
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  return (
    <DialogForm
      submitLabel="Gözlemi ekle"
      busyLabel="Ekleniyor…"
      ready={!!text.trim()}
      onSubmit={async () => {
        await api.observations.create({ raw_content: text.trim(), source_url: url.trim() || null });
        toast("Gözlem eklendi, terfi kuyruğunda bekliyor.", "success");
        onCreated();
      }}
    >
      <Field id="gozlem-metin" label="Ham metin">
        <Textarea id="gozlem-metin" value={text} onChange={(e) => setText(e.target.value)} rows={7} />
      </Field>
      <Field id="gozlem-adres" label="Nereden aldın?" optional hint="Adres verirsen kaynağı ve bağımsızlığı kendiliğinden eşleşir.">
        <Input id="gozlem-adres" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
      </Field>
    </DialogForm>
  );
}

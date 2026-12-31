"use client";

import { Suspense, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { errText, fmtDate, fmtInt, fmtPercent, matches } from "@/lib/format";
import type { EvidenceVaultItem, ExtractionStatus } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { Page, PageHeader } from "@/components/desk/page";
import { EvidenceClaimLinkDialog } from "@/components/forms/evidence-link-dialog";
import { EvidenceObservationDialog } from "@/components/forms/evidence-observation-dialog";
import { EVIDENCE_TYPES } from "@/components/forms/evidence-source";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { TypeCombo } from "@/components/forms/type-combo";
import { isImagePath, MediaPanel } from "@/components/pivot/media-panel";
import { useBasis } from "@/lib/basis";
import { Akis } from "@/components/havza/akis";
import { Savak } from "@/components/havza/savak";
import { Puan } from "@/components/provenance/confidence";
import { DocumentFingerprint } from "@/components/provenance/document-fingerprint";
import { InjectionWarning } from "@/components/provenance/injection-warning";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";

const BUSY: ExtractionStatus[] = ["PENDING", "RUNNING"];
const isBusy = (e: EvidenceVaultItem) => !!e.extraction_status && BUSY.includes(e.extraction_status);

/** Kasadaki dosyanın yolu `<2hex>/<16hex>-<özgün ad>`. Yalnız bu kalıpta önek kırpılır; elle girilmiş
 * bir adres ya da yol olduğu gibi kalır. */
const STORED = /^[0-9a-f]{2}\/[0-9a-f]{16}-(.+)$/;

export default function EvidencePage() {
  return (
    <Suspense fallback={<Page><SkeletonRows /></Page>}>
      <Vault />
    </Suspense>
  );
}

function Vault() {
  const only = useSearchParams().get("id");
  // Yoklama yalnız işlenen bir belge varken açık; iş bitince kendiliğinden durur.
  const [live, setLive] = useState(false);
  const { data, error, loading, reload } = useApi(() => api.evidence.list(), [], { pollMs: live ? 1500 : undefined });
  const [query, setQuery] = useState("");
  const flow = useRef<HTMLDivElement>(null);
  const busy = (data ?? []).filter(isBusy).length;
  if (live !== busy > 0) setLive(busy > 0);

  const rows = useMemo(
    () =>
      (data ?? [])
        .filter((e) => (only ? e.id === only : matches(query, e.evidence_type, e.file_path, e.content_hash, ...e.linked_claims.map((c) => c.headline))))
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [data, query, only]
  );
  const loose = (data ?? []).filter((e) => e.linked_claims.length === 0).length;

  return (
    <Page>
      <PageHeader
        title={!data ? "Kanıt Kasası" : data.length ? `${fmtInt(data.length)} kanıt${loose ? `, ${fmtInt(loose)} tanesi hiçbir iddiaya bağlı değil` : ""}` : "Kanıt Kasası boş"}
        lead={
          only ? (
            <>
              Tek kayıt gösteriliyor.{" "}
              <Link href="/evidence" className="link">
                Bütün kasayı göster
              </Link>
            </>
          ) : (
            "Dosyalar içeriklerinin SHA-256 özetiyle saklanır. Aynı dosya iki kez kaydedilmez, sonradan değişirse belli olur."
          )
        }
        actions={
          <FormDialog trigger={<Button>Kanıt yükle</Button>} title="Kasaya kanıt yükle" description="Dosya bu bilgisayarda kalır. Belgelerin metni ve üst verisi kendiliğinden okunur.">
            <Upload types={data?.map((e) => e.evidence_type) ?? []} onUploaded={reload} />
          </FormDialog>
        }
      />
      {busy > 0 && (
        <p role="status" className="rounded-lg bg-[#ffffff0f] px-4 py-3 text-text-secondary">
          {fmtInt(busy)} belge işleniyor, liste kendiliğinden yenilenir.
        </p>
      )}
      {!only && <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Dosya adı, tür, SHA-256 ya da bağlı iddia ara" aria-label="Kanıt ara" className="max-w-md" />}
      {loading && !data && <SkeletonRows count={4} />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data && rows.length === 0 && (
        <EmptyState title={query || only ? "Eşleşen kanıt yok" : "Henüz kanıt yok"} description={query ? "Aramayı gevşet." : "Bir belge ya da görsel yükle, sonra desteklediği iddiaya bağla."} />
      )}
      {/* Belgenin payı bağlandığı iddianın kanıt dolgusuna akar; çürüten belge mercandır. */}
      <div ref={flow} className="relative">
        <ul className="flex flex-col">
          {rows.map((item) => (
            <Item key={item.id} item={item} onChanged={reload} />
          ))}
        </ul>
        <Akis
          kap={flow}
          className="max-lg:hidden"
          kollar={rows.flatMap((e) =>
            e.linked_claims.map((c, i) => ({
              from: `belge/${e.id}`,
              to: c.stance === "CONTRADICTS" ? `iddia/${e.id}/${c.claim_id}` : `iddia/${e.id}/${c.claim_id}/evidence`,
              color: c.stance === "CONTRADICTS" ? "var(--karsi)" : "var(--belge)",
              w: Math.max(4, 28 / e.linked_claims.length),
              dy: (i - (e.linked_claims.length - 1) / 2) * (32 / e.linked_claims.length),
              wTo: 10,
            }))
          )}
        />
      </div>
    </Page>
  );
}

function Upload({ types, onUploaded }: { types: string[]; onUploaded: () => void }) {
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [type, setType] = useState("belge");
  const tooBig = !!file && file.size > 50 * 1024 * 1024;
  return (
    <DialogForm
      submitLabel="Kasaya ekle"
      busyLabel="Yükleniyor…"
      ready={!!file && !tooBig && !!type.trim()}
      onSubmit={async () => {
        const f = file as File;
        await api.evidence.upload({ file: f, evidence_type: type.trim() });
        toast(`${f.name} kasaya eklendi.`, "success");
        onUploaded();
      }}
    >
      <Field id="kanit-dosya" label="Dosya" hint={tooBig ? undefined : "En fazla 50 MB."}>
        <Input
          id="kanit-dosya"
          ref={input}
          type="file"
          aria-invalid={tooBig}
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            setFile(f);
            if (f && isImagePath(f.name) && type === "belge") setType("fotoğraf");
          }}
          className="file:mr-3 file:rounded-sm file:border-0 file:bg-line file:px-2 file:text-foreground"
        />
        {tooBig && <p className="text-sm text-priority-critical-text">Dosya 50 MB sınırını aşıyor.</p>}
      </Field>
      <Field id="kanit-turu" label="Tür">
        <TypeCombo id="kanit-turu" value={type} onChange={setType} suggestions={[...EVIDENCE_TYPES, ...types]} placeholder="Örnek: ekran görüntüsü" />
      </Field>
    </DialogForm>
  );
}

function Item({ item, onChanged }: { item: EvidenceVaultItem; onChanged: () => void }) {
  const st = item.extraction_status;
  const name = item.file_path?.match(STORED)?.[1] ?? item.file_path;
  const image = isImagePath(item.file_path);
  const basis = useBasis(item.linked_claims.map((c) => ({ id: c.claim_id, confidence: c.confidence })));
  const read = st === "DONE" || st === "NO_TEXT_LAYER";
  return (
    <li className="satir-sanal grid gap-x-28 gap-y-4 border-b border-line py-5 lg:grid-cols-[minmax(0,4fr)_minmax(0,6fr)]">
      <div data-kol={`belge/${item.id}`} className="tas min-w-0 self-start rounded-lg border-r-6 border-belge p-4">
      <div className="flex flex-col gap-3">
        <div className="min-w-0">
          <h2 className="font-medium break-all">{name ?? "Dosya adı yok"}</h2>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-text-tertiary">
            <span className="text-text-secondary">{item.evidence_type}</span>
            <span>{fmtDate(item.collected_at ?? item.created_at)}</span>
            {item.content_hash && (
              <span className="font-mono text-xs leading-5" title={`SHA-256: ${item.content_hash}`}>
                {item.content_hash.slice(0, 12)}
              </span>
            )}
            <Reading item={item} />
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {item.has_file && (
            <Button size="sm" variant="ghost" nativeButton={false} render={<a href={api.evidence.fileUrl(item.id)} download />}>
              İndir
            </Button>
          )}
          {st === "DONE" && (
            <Button size="sm" variant="ghost" nativeButton={false} render={<a href={api.evidence.textUrl(item.id)} target="_blank" rel="noopener noreferrer" />}>
              Metni aç
            </Button>
          )}
          {item.has_file && (st === "NO_TEXT_LAYER" || item.text_source === "ocr") && (
            <Action
              label={item.text_source === "ocr" ? "OCR'ı yinele" : "OCR ile oku"}
              run={async () => {
                const r = await api.evidence.ocr(item.id);
                return `OCR sıraya alındı${r.lang ? ` (${r.lang})` : ""}.`;
              }}
              fallback="OCR başlatılamadı."
              onDone={onChanged}
            />
          )}
          {item.has_file && (st === null || st === "CORRUPT" || st === "FAILED") && (
            <Action
              label={st === null ? "Metnini oku" : "Yeniden dene"}
              run={async () => {
                await api.evidence.extract(item.id);
                return "Belge okunmak üzere sıraya alındı.";
              }}
              fallback="Belge sıraya alınamadı."
              onDone={onChanged}
            />
          )}
          {st === "DONE" && <EvidenceObservationDialog evidenceId={item.id} pageCount={item.page_count} onCreated={onChanged} />}
          <EvidenceClaimLinkDialog evidenceId={item.id} onLinked={onChanged} />
        </div>
      </div>
      {read && <Injection evidenceId={item.id} />}
      </div>
      {item.linked_claims.length === 0 ? (
        <p className="text-sm text-text-tertiary">Hiçbir iddiaya bağlı değil, bu haliyle hiçbir puanı etkilemiyor.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {item.linked_claims.map((c) => (
            <li key={`${c.claim_id}-${c.stance}`} className="flex items-start gap-3.5">
              <Savak kol={`iddia/${item.id}/${c.claim_id}`} confidence={c.confidence} basis={basis.get(c.claim_id)} contradicted={c.knowledge_state === "CONTRADICTED"} className="h-20 w-7" />
              <div className="min-w-0 flex-1">
                <Link href={`/claims/view?id=${encodeURIComponent(c.claim_id)}`} className="leading-snug wrap-anywhere hover:underline hover:decoration-line-strong hover:underline-offset-3">
                  {c.headline}
                </Link>
                <p className="mt-1 text-sm text-text-tertiary">
                  {c.stance === "CONTRADICTS" ? "bu belge çürütüyor" : "bu belge destekliyor"}
                  {c.source_name && `, kaynağı ${c.source_name}`}
                </p>
              </div>
              <Puan state={c.knowledge_state} confidence={c.confidence} />
            </li>
          ))}
        </ul>
      )}
      {/* Künye ve görsel analizi geniştir: dar karta sığmaz, satırın bütününü kullanır. */}
      {(image || read) && <div className="min-w-0 lg:col-span-2">{image ? <MediaPanel evidenceId={item.id} /> : <DocumentFingerprint evidenceId={item.id} />}</div>}
    </li>
  );
}

/** Belgenin okunup okunmadığı. Hiçbir sınır sessiz kalmaz: taranmış, parolalı ya da bozuk belge
 * "işlendi" gibi görünmez; OCR sonucu belgenin kendi metninden ayrılır. */
function Reading({ item }: { item: EvidenceVaultItem }) {
  const warn = (text: string) => (
    <span className="text-priority-medium-text" title={item.extraction_error ?? undefined}>
      {text}
    </span>
  );
  if (!item.has_file) return warn("dosyası yerinde değil");
  const pages = item.page_count ? `${fmtInt(item.page_count)} sayfa ` : "";
  switch (item.extraction_status) {
    case "PENDING":
    case "RUNNING":
      return <span className="text-text-secondary">{item.page_count ? `${fmtInt(item.pages_done ?? 0)}/${fmtInt(item.page_count)} sayfa okundu` : "okunuyor…"}</span>;
    case "DONE":
      return item.text_source === "ocr" ? (
        warn(`${pages}OCR ile okundu${item.ocr_confidence != null ? `, ortalama ${fmtPercent(item.ocr_confidence)} güvenle` : ""}`)
      ) : (
        <span>{pages}okundu</span>
      );
    case "NO_TEXT_LAYER":
      return warn(isImagePath(item.file_path) ? "görselden metin alınmadı" : "taranmış belge, metni yok");
    case "ENCRYPTED":
      return warn("parola korumalı, okunamadı");
    case "CORRUPT":
      return warn("dosya bozuk, okunamadı");
    case "FAILED":
      return warn(`okunamadı${item.extraction_error ? `: ${item.extraction_error}` : ""}`);
    default:
      return null;
  }
}

function Action({ label, run, fallback, onDone }: { label: string; run: () => Promise<string>; fallback: string; onDone: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      size="sm"
      variant="outline"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          toast(await run(), "success");
          onDone();
        } catch (err) {
          toast(errText(err, fallback), "error");
        } finally {
          setBusy(false);
        }
      }}
    >
      {label}
    </Button>
  );
}

/** Uyarı liste yanıtında taşınmaz, yalnız okunmuş belgeler için ayrıca çekilir. */
function Injection({ evidenceId }: { evidenceId: string }) {
  const { data } = useApi(() => api.evidence.extraction(evidenceId), [evidenceId]);
  if (!data?.injection_hits?.length) return null;
  return (
    <div className="mt-3">
      <InjectionWarning hits={data.injection_hits} />
    </div>
  );
}

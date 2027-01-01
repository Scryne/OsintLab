"use client";

import { useState } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { firstLine, fmtInt, fmtScore } from "@/lib/format";
import type { KnowledgeState } from "@/lib/types";
import { STATUS_LABELS } from "@/lib/labels";
import { PARTS, useBasis } from "@/lib/basis";
import { Dolgu, ScoreBar } from "@/components/provenance/score-bar";

/** Durumların sırası. Durum renkle değil adıyla ve puanıyla söylenir; renk yalnız çelişkide vardır
 * (DESIGN.md "Colors"). */
export const CONFIDENCE_ORDER: KnowledgeState[] = [
  "UNKNOWN",
  "OBSERVED",
  "REPORTED",
  "SUPPORTED",
  "CORROBORATED",
  "HIGH_CONFIDENCE",
];

/** `backend/app/confidence.py` eşikleri. */
export const THRESHOLDS: { at: number; state: KnowledgeState }[] = [
  { at: 0.45, state: "SUPPORTED" },
  { at: 0.65, state: "CORROBORATED" },
  { at: 0.85, state: "HIGH_CONFIDENCE" },
];
export const SUPPORTED_THRESHOLD = 0.45;

/** Yazıdaki ton. */
export const CONFIDENCE_TEXT_VAR: Record<KnowledgeState, string> = {
  UNKNOWN: "var(--confidence-unknown-text)",
  OBSERVED: "var(--confidence-observed-text)",
  REPORTED: "var(--confidence-reported-text)",
  SUPPORTED: "var(--confidence-supported-text)",
  CORROBORATED: "var(--confidence-corroborated-text)",
  HIGH_CONFIDENCE: "var(--confidence-high_confidence-text)",
  CONTRADICTED: "var(--confidence-contradicted-text)",
};

export const CONFIDENCE_LABEL_TR: Record<KnowledgeState, string> = STATUS_LABELS.knowledge;

/** Satır içi güven: puan, çubuk ve durumun adı. `claimId` verilirse çubuk puanın dökümüyle dolar. */
export function ConfidenceBadge({
  state,
  confidence,
  claimId,
  className,
}: {
  state: KnowledgeState;
  confidence?: number | null;
  claimId?: string;
  className?: string;
}) {
  const scored = typeof confidence === "number";
  const basis = useBasis(claimId && scored ? [{ id: claimId, confidence }] : []);
  return (
    <span className={cn("inline-flex items-center gap-2 text-sm leading-5 font-medium whitespace-nowrap", className)} style={{ color: CONFIDENCE_TEXT_VAR[state] }}>
      {scored && <span className="text-base tabular-nums">{fmtScore(confidence)}</span>}
      {scored && <ScoreBar confidence={confidence} basis={claimId ? basis.get(claimId) : null} contradicted={state === "CONTRADICTED"} className="w-14" />}
      {CONFIDENCE_LABEL_TR[state]}
    </span>
  );
}

/** Puan okuması: sayı, altında çubuğu ve durumu. Listelerin sağ sütunudur. `id` verilirse çubuk puanın
 * dört katkısıyla dolar. */
export function Puan({ id, state, confidence, className }: { id?: string; state: KnowledgeState; confidence: number; className?: string }) {
  const basis = useBasis(id ? [{ id, confidence }] : []);
  return (
    <span className={cn("flex w-24 shrink-0 flex-col items-end", className)} style={{ color: CONFIDENCE_TEXT_VAR[state] }}>
      <span className="text-lg leading-none font-medium tabular-nums">{fmtScore(confidence)}</span>
      <ScoreBar confidence={confidence} basis={id ? basis.get(id) : null} contradicted={state === "CONTRADICTED"} className="mt-2 w-full" />
      <span className="mt-1.5 text-sm leading-none">{CONFIDENCE_LABEL_TR[state]}</span>
    </span>
  );
}

/** Eşik adları, çubuğun altında. */
function EsikAdlari() {
  return (
    <span aria-hidden className="@container relative mt-2 block h-5 text-sm leading-tight text-text-tertiary tabular-nums">
      {THRESHOLDS.map((t, i) => (
        <span key={t.at} className={cn("absolute whitespace-nowrap", i === 2 && "right-0")} style={i === 2 ? undefined : { left: `${t.at * 100}%` }}>
          {fmtScore(t.at)} <span className="hidden @[34rem]:inline">{CONFIDENCE_LABEL_TR[t.state]}</span>
        </span>
      ))}
    </span>
  );
}

export type AxisClaim = { id: string; confidence: number; knowledge_state: KnowledgeState; text?: string };

/** Aralıklar eşiklerle aynı yerden bölünür: 0,45, 0,65 ve 0,85 birer aralığın başıdır. */
const ARALIK = [0, 0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85];
const aralikOf = (c: number) => ARALIK.findLastIndex((a) => c >= a - 1e-9);
const aralikAdi = (i: number) => `${fmtScore(ARALIK[i])} ile ${fmtScore(ARALIK[i + 1] ?? 1)} arası`;

/** İddiaların puan dağılımı: her çubuk bir puan aralığı, boyu o aralıktaki iddia sayısı. Çubuğa basınca
 * o aralığın iddiaları listelenir; `yan` listeyi grafiğin yanına, ayrı bir panele koyar. */
export function ConfidenceDistribution({ claims, height = 120, baslik, yan = false, className }: { claims: AxisClaim[]; height?: number; baslik?: React.ReactNode; yan?: boolean; className?: string }) {
  const bins = ARALIK.map((_, i) => claims.filter((c) => aralikOf(c.confidence) === i).sort((a, b) => b.confidence - a.confidence || a.id.localeCompare(b.id)));
  const fullest = bins.reduce((best, b, i) => (b.length >= bins[best].length ? i : best), 0);
  const [picked, setPicked] = useState<number | null>(null);
  const at = picked ?? (yan ? fullest : null);
  const most = Math.max(1, ...bins.map((b) => b.length));
  // Tepede sayı ve eşik yazısı için pay kalır; en yüksek çubuk tavana değmez.
  const top = most < 5 ? 5 : Math.ceil((most * 1.15) / 5) * 5;
  const contradicted = claims.filter((c) => c.knowledge_state === "CONTRADICTED").length;
  const strong = claims.filter((c) => c.confidence >= SUPPORTED_THRESHOLD && c.knowledge_state !== "CONTRADICTED").length;

  const chart = (
    <div role="group" aria-label={`${claims.length} iddianın puan dağılımı: ${strong} tanesi 0,45 eşiğinin üstünde, ${contradicted} tanesi çelişkili.`} className="relative mt-6 pb-7 pl-7">
      <div aria-hidden className="absolute inset-x-0 top-0" style={{ height }}>
        {[0, 0.5, 1].map((o) => (
          <span key={o} className="absolute inset-x-0 flex h-0 items-center gap-2 text-sm text-text-tertiary tabular-nums" style={{ bottom: `${o * 100}%` }}>
            <span className="w-5">{o === 0.5 ? (top % 2 ? "" : top / 2) : top * o}</span>
            <span className="h-px flex-1 bg-line" />
          </span>
        ))}
      </div>
      <div className="relative grid grid-cols-9 gap-1 sm:gap-2" style={{ height }}>
        {bins.map((list, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={at === i}
            aria-label={`${aralikAdi(i)}, ${list.length} iddia`}
            disabled={!list.length}
            onClick={() => setPicked(at === i && !yan ? null : i)}
            className="group relative flex h-full items-end focus-visible:outline-offset-4"
          >
            <span aria-hidden className={cn("sutun w-full rounded-t-[4px]", at === i && "sutun-secili")} style={{ height: `${(list.length / top) * 100}%`, animationDelay: `${i * 28}ms` }} />
            {list.length > 0 && (
              <span aria-hidden className="absolute inset-x-0 pb-1.5 text-center text-base font-medium tabular-nums" style={{ bottom: `${(list.length / top) * 100}%` }}>
                {list.length}
              </span>
            )}
            <span aria-hidden className={cn("absolute inset-x-0 top-full pt-2 text-center text-sm tabular-nums", at === i ? "text-foreground" : "text-text-tertiary")}>
              {fmtScore(ARALIK[i])}
            </span>
          </button>
        ))}
      </div>
      <span aria-hidden className="pointer-events-none absolute -top-5 bottom-7 border-l border-dashed border-karar/70" style={{ left: "calc(1.75rem + (100% - 1.75rem) * 4 / 9)" }}>
        <span className="absolute top-0 left-2 text-sm leading-none whitespace-nowrap text-text-secondary">0,45 üstü destekleniyor</span>
      </span>
    </div>
  );
  const list = at != null && (
    <ul className={cn("-mx-2 flex flex-col overflow-y-auto overscroll-contain", yan ? "max-h-80" : "mt-3 max-h-72")}>
      {bins[at].map((c) => (
        <li key={c.id}>
          <Link href={`/claims/view?id=${encodeURIComponent(c.id)}`} className="satir flex items-center gap-4 rounded-md px-2 py-2.5">
            <span className="line-clamp-2 min-w-0 flex-1 leading-snug wrap-anywhere">{c.text ? firstLine(c.text) : "İddiayı aç"}</span>
            <Puan id={c.id} state={c.knowledge_state} confidence={c.confidence} />
          </Link>
        </li>
      ))}
    </ul>
  );
  if (!yan)
    return (
      <div className={className}>
        {chart}
        {at != null && (
          <h3 aria-live="polite" className="mt-3 font-medium">
            {aralikAdi(at)}, {fmtInt(bins[at].length)} iddia
          </h3>
        )}
        {list}
      </div>
    );
  return (
    <div className={cn("grid gap-3.5 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]", className)}>
      <section aria-label="İddiaların güveni" className="panel min-w-0 p-5">
        {baslik}
        {chart}
      </section>
      <section aria-label="Seçili aralık" className="panel min-w-0 p-5">
        <h2 aria-live="polite" className="section-title mb-2">
          {aralikAdi(at!)}, {fmtInt(bins[at!].length)} iddia
        </h2>
        {list}
      </section>
    </div>
  );
}

/** Tek iddianın puanı: büyük sayı, durumu, eşik adlarıyla geniş çubuk; altında hangi payın ne olduğu.
 * Hesap tablosunun hemen üstünde durduğunda `lejant` kapatılır, tablo aynı şeyi zaten söyler. */
export function ConfidenceRuler({
  state,
  confidence,
  claimId,
  labels = true,
  lejant = true,
  className,
}: {
  state: KnowledgeState;
  confidence: number;
  claimId?: string;
  labels?: boolean;
  lejant?: boolean;
  className?: string;
}) {
  const basis = useBasis(claimId ? [{ id: claimId, confidence }] : []);
  const parts = claimId ? basis.get(claimId)?.parts : undefined;
  return (
    <div className={className}>
      <p className="mb-3 flex items-baseline gap-3">
        <span className="rakam text-4xl">{fmtScore(confidence)}</span>
        <span style={{ color: CONFIDENCE_TEXT_VAR[state] }}>{CONFIDENCE_LABEL_TR[state]}</span>
      </p>
      <ScoreBar esikler confidence={confidence} basis={claimId ? basis.get(claimId) : null} contradicted={state === "CONTRADICTED"} className="h-3 w-full" />
      {labels && <EsikAdlari />}
      {labels && lejant && parts && (
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-text-secondary">
          {PARTS.map((p) => (
            <li key={p.key} className="inline-flex items-center gap-2">
              <Dolgu kind={parts[p.key] > 0 ? p.key : "eksik"} />
              {p.label} <span className="tabular-nums">{fmtScore(parts[p.key])}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Durum süzgeci: her durum kaç kayıt taşıdığını söyler. */
export function ConfidenceFilter({
  active,
  counts,
  onSelect,
  className,
}: {
  active: KnowledgeState | null;
  counts?: Partial<Record<KnowledgeState, number>>;
  onSelect: (state: KnowledgeState | null) => void;
  className?: string;
}) {
  return (
    <div role="group" aria-label="Güven durumuna göre süz" className={cn("flex flex-wrap gap-1", className)}>
      {[...CONFIDENCE_ORDER, "CONTRADICTED" as const].map((state) => {
        const on = active === state;
        const n = counts?.[state];
        if (counts && !n && !on) return null;
        return (
          <button
            key={state}
            type="button"
            aria-pressed={on}
            onClick={() => onSelect(on ? null : state)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-base font-medium transition-colors",
              on ? "secili-yuzey" : "text-text-secondary hover:bg-[#ffffff0d] hover:text-foreground"
            )}
          >
            {state === "CONTRADICTED" && <span aria-hidden className="h-3.5 w-1 rounded-full bg-karsi" />}
            {CONFIDENCE_LABEL_TR[state]}
            {n != null && <span className="text-text-tertiary tabular-nums">{n}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** İddia satırı: her listede aynı düzen. Solda metin ve künye, sağda puan. */
export function ClaimLine({
  id,
  text,
  state,
  confidence,
  meta,
  superseded,
  action,
  children,
}: {
  id: string;
  text: string;
  state: KnowledgeState;
  confidence: number;
  meta?: React.ReactNode;
  superseded?: boolean;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-5 py-3">
      <div className="min-w-0 flex-1">
        <Link
          href={`/claims/view?id=${encodeURIComponent(id)}`}
          className={cn("leading-snug text-pretty wrap-anywhere hover:underline hover:decoration-line-strong hover:underline-offset-3", superseded ? "text-text-tertiary line-through" : "text-foreground")}
        >
          {text}
        </Link>
        {meta && <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-tertiary">{meta}</div>}
        {children}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">
        <Puan id={id} state={state} confidence={confidence} />
        {action}
      </div>
    </div>
  );
}

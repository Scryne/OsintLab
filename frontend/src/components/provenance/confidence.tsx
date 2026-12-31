"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { fmtScore } from "@/lib/format";
import type { KnowledgeState } from "@/lib/types";
import { STATUS_LABELS } from "@/lib/labels";
import { PARTS, useBasis } from "@/lib/basis";
import { ESIK, Savak } from "@/components/havza/savak";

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

export const CONFIDENCE_COLOR_VAR: Record<KnowledgeState, string> = {
  UNKNOWN: "var(--confidence-unknown)",
  OBSERVED: "var(--confidence-observed)",
  REPORTED: "var(--confidence-reported)",
  SUPPORTED: "var(--confidence-supported)",
  CORROBORATED: "var(--confidence-corroborated)",
  HIGH_CONFIDENCE: "var(--confidence-high_confidence)",
  CONTRADICTED: "var(--confidence-contradicted)",
};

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

/** Satır içi güven: yatay savak, puan ve durumun adı. `claimId` verilirse savak puanın dökümüyle dolar. */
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
      {scored && <Savak yatay confidence={confidence} basis={claimId ? basis.get(claimId) : null} contradicted={state === "CONTRADICTED"} />}
      {scored && <span className="text-base font-semibold tabular-nums">{fmtScore(confidence)}</span>}
      {CONFIDENCE_LABEL_TR[state]}
    </span>
  );
}

/** Puan ve durum, iki satır: liste satırlarının sağındaki okuma. */
export function Puan({ state, confidence, className }: { state: KnowledgeState; confidence: number; className?: string }) {
  return (
    <span className={cn("flex shrink-0 flex-col items-end leading-none", className)} style={{ color: CONFIDENCE_TEXT_VAR[state] }}>
      <span className="text-xl font-medium tabular-nums">{fmtScore(confidence)}</span>
      <span className="mt-1.5 text-sm">{CONFIDENCE_LABEL_TR[state]}</span>
    </span>
  );
}

/** Eşik adları, savağın altında ya da yanında. */
function EsikAdlari() {
  return (
    <span aria-hidden className="relative mt-1.5 block h-10 text-sm leading-tight text-text-tertiary tabular-nums sm:h-5">
      {THRESHOLDS.map((t, i) => (
        <span key={t.at} className={cn("absolute whitespace-nowrap", i === 2 && "right-0", i === 1 && "max-sm:top-5")} style={i === 2 ? undefined : { left: `${t.at * 100}%` }}>
          {fmtScore(t.at)} <span>{CONFIDENCE_LABEL_TR[t.state]}</span>
        </span>
      ))}
    </span>
  );
}

export type AxisClaim = { id: string; confidence: number; knowledge_state: KnowledgeState; label?: string };

/** Havzanın kesiti: her iddia tepeden sarkan bir su sütunu, en güçlüden zayıfa. Sütunun boyu puan,
 * renkleri puanın kaynağıdır; yatay çizgiler eşiklerdir. Sütun az kalıyorsa hangi rengin eksik olduğu
 * bakışta görülür. */
export function ConfidenceDistribution({ claims, height = 72, className }: { claims: AxisClaim[]; height?: number; className?: string }) {
  const router = useRouter();
  const basis = useBasis(claims);
  const [at, setAt] = useState<number | null>(null);
  const sorted = [...claims].sort((a, b) => b.confidence - a.confidence || a.id.localeCompare(b.id));
  const contradicted = claims.filter((c) => c.knowledge_state === "CONTRADICTED").length;
  const strong = claims.filter((c) => c.confidence >= SUPPORTED_THRESHOLD && c.knowledge_state !== "CONTRADICTED").length;
  const H = Math.max(120, height * 1.9);
  const hit = at == null ? null : sorted[at];
  return (
    <div className={className}>
      <div
        role="img"
        aria-label={`${claims.length} iddianın güven dağılımı: ${strong} tanesi 0,45 eşiğinin üstünde, ${contradicted} tanesi çelişkili.`}
        className="relative overflow-x-auto overflow-y-hidden pr-24 sm:pr-32"
        style={{ height: H }}
        onMouseLeave={() => setAt(null)}
      >
        {ESIK.map((t, i) => (
          <span key={t} aria-hidden className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-[#f1f5ef59]" style={{ top: t * H }}>
            <span className="absolute right-0 bottom-0.5 text-sm leading-none text-text-tertiary tabular-nums">
              {fmtScore(t)} <span className="max-sm:hidden">{CONFIDENCE_LABEL_TR[THRESHOLDS[i].state].toLocaleLowerCase("tr")}</span>
            </span>
          </span>
        ))}
        <div className="flex h-full items-start gap-[3px]">
          {sorted.map((c, i) => {
            const parts = basis.get(c.id)?.parts;
            const sum = parts ? PARTS.reduce((a, p) => a + parts[p.key], 0) : 0;
            const scale = sum ? Math.min(1, c.confidence / sum) : 1;
            return (
              <span
                key={c.id}
                onMouseEnter={() => setAt(i)}
                onClick={() => router.push(`/claims/view?id=${encodeURIComponent(c.id)}`)}
                className={cn("flex h-full max-w-7 min-w-[5px] flex-1 cursor-pointer flex-col", at != null && at !== i && "opacity-45")}
              >
                {parts ? (
                  PARTS.map((p) =>
                    parts[p.key] > 0 ? <span key={p.key} className={cn("w-full shrink-0 border-b border-[#0b2a30]", p.fill)} style={{ height: parts[p.key] * scale * H }} /> : null
                  )
                ) : (
                  <span className="w-full shrink-0 bg-line-strong" style={{ height: c.confidence * H }} />
                )}
                {c.knowledge_state === "CONTRADICTED" && <span className="h-1 w-full shrink-0 bg-karsi" />}
              </span>
            );
          })}
        </div>
      </div>
      <p aria-hidden className="mt-2 flex min-h-6 items-baseline gap-3 text-sm text-text-tertiary">
        {hit ? (
          <>
            <span className="font-semibold text-foreground tabular-nums">{fmtScore(hit.confidence)}</span>
            <span className="min-w-0 truncate text-text-secondary">{hit.label ?? CONFIDENCE_LABEL_TR[hit.knowledge_state]}</span>
          </>
        ) : (
          <span className="flex flex-wrap gap-x-4 gap-y-1">
            {PARTS.map((p) => (
              <span key={p.key} className="inline-flex items-center gap-1.5">
                <span className={cn("h-3 w-4 rounded-xs", p.fill)} />
                {p.unit}
              </span>
            ))}
            {contradicted > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1 w-4 bg-karsi" />
                çelişkili
              </span>
            )}
          </span>
        )}
      </p>
    </div>
  );
}

/** Tek iddianın savağı, geniş ve yatay. `projected` önerilen bağ kurulursa varılacak yerdir. */
export function ConfidenceRuler({
  state,
  confidence,
  claimId,
  projected,
  labels = true,
  className,
}: {
  state: KnowledgeState;
  confidence: number;
  claimId?: string;
  projected?: number | null;
  labels?: boolean;
  className?: string;
}) {
  const basis = useBasis(claimId ? [{ id: claimId, confidence }] : []);
  const gain = projected != null && projected > confidence ? projected - confidence : 0;
  return (
    <div className={cn("pt-3", className)}>
      <span className="relative block">
        <Savak yatay confidence={confidence} basis={claimId ? basis.get(claimId) : null} contradicted={state === "CONTRADICTED"} className="h-6 w-full" />
        {gain > 0 && (
          <span
            aria-hidden
            className="absolute inset-y-0 rounded-xs border-2 border-dashed border-karar bg-[#f7f3d62e]"
            style={{ left: `${confidence * 100}%`, width: `${gain * 100}%` }}
          />
        )}
      </span>
      {labels && <EsikAdlari />}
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
              on ? "bg-[#ffffff24] text-foreground shadow-[inset_0_1px_0_#ffffff24]" : "text-text-secondary hover:bg-[#ffffff0d] hover:text-foreground"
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

/** İddia satırı: her listede aynı düzen. Solda savak, ortada metin ve künye, sağda puan. */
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
  const basis = useBasis([{ id, confidence }]);
  return (
    <div className="flex items-start gap-4 py-3">
      <Savak confidence={confidence} basis={basis.get(id)} contradicted={state === "CONTRADICTED"} className="h-14 w-6" />
      <div className="min-w-0 flex-1">
        <Link
          href={`/claims/view?id=${encodeURIComponent(id)}`}
          className={cn("leading-snug text-pretty break-words hover:underline hover:decoration-line-strong hover:underline-offset-3", superseded ? "text-text-tertiary line-through" : "text-foreground")}
        >
          {text}
        </Link>
        {meta && <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-tertiary">{meta}</div>}
        {children}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-2">
        <Puan state={state} confidence={confidence} />
        {action}
      </div>
    </div>
  );
}

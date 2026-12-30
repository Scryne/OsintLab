import Link from "next/link";
import { cn } from "@/lib/utils";
import { fmtScore } from "@/lib/format";
import type { KnowledgeState } from "@/lib/types";
import { STATUS_LABELS } from "@/lib/labels";

/** Güven yelpazesi: soğuktan sıcağa rampa. CONTRADICTED rampanın dışındadır (DESIGN.md "Colors"). */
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

/** Metin tonu ayrı: ham rampa rengi küçük yazıda 4,5:1'i geçmez. */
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

const pct = (v: number) => `${Math.min(100, Math.max(0, v * 100))}%`;

/** Satır içi güven işareti: küçük cetvel + durum + puan. Cetvelin çentiği 0,45 eşiğidir. */
export function ConfidenceBadge({
  state,
  confidence,
  className,
}: {
  state: KnowledgeState;
  confidence?: number | null;
  className?: string;
}) {
  const color = CONFIDENCE_COLOR_VAR[state];
  return (
    <span
      className={cn("inline-flex items-center gap-2 font-display text-[0.8125rem] leading-5 font-medium whitespace-nowrap", className)}
      style={{ color: CONFIDENCE_TEXT_VAR[state] }}
    >
      {typeof confidence === "number" ? (
        <span aria-hidden className="relative h-3 w-11 shrink-0">
          <span className="absolute inset-x-0 top-1/2 h-px bg-line-strong/70" />
          <span className="absolute top-[3px] h-1.5 w-px bg-line-strong" style={{ left: "45%" }} />
          <span className="absolute top-1/2 left-0 h-[3px] -translate-y-1/2" style={{ width: pct(confidence), backgroundColor: color }} />
        </span>
      ) : (
        <span aria-hidden className="size-1.5 shrink-0" style={{ backgroundColor: color }} />
      )}
      {CONFIDENCE_LABEL_TR[state]}
      {typeof confidence === "number" && <span className="tabular-nums">{fmtScore(confidence)}</span>}
    </span>
  );
}

/** Güven ekseninin gövdesi: 0–1 cetvel, eşik çentikleri ve bölge adları. */
export function ConfidenceScale({ children, labels = true, className }: { children?: React.ReactNode; labels?: boolean; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      {children}
      <div aria-hidden className="relative h-px bg-line-strong">
        {[0, 1].map((v) => (
          <span key={v} className="absolute top-0 h-2 w-px bg-line-strong" style={{ left: v ? "calc(100% - 1px)" : 0 }} />
        ))}
        {THRESHOLDS.map((t) => (
          <span key={t.at} className="absolute top-0 h-2 w-px bg-text-secondary" style={{ left: pct(t.at) }} />
        ))}
      </div>
      {labels && (
        <div aria-hidden className="relative mt-2.5 h-9 font-display text-xs leading-tight text-text-tertiary tabular-nums sm:h-5">
          <span className="absolute left-0">Tek kaynak bölgesi</span>
          {THRESHOLDS.map((t, i) => (
            <span
              key={t.at}
              className={cn("absolute whitespace-nowrap", i === 2 ? "right-0 max-sm:top-4" : "", i === 1 && "max-sm:top-4")}
              style={i === 2 ? undefined : { left: pct(t.at) }}
            >
              {fmtScore(t.at)} <span className="max-sm:hidden">{CONFIDENCE_LABEL_TR[t.state]}</span>
              <span className="sm:hidden">{CONFIDENCE_LABEL_TR[t.state].split(" ")[0]}</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export type AxisClaim = { id: string; confidence: number; knowledge_state: KnowledgeState; label?: string };

const BINS = 50;

/** İddiaların eksendeki dağılımı. Çelişkili iddia rampanın dışında olduğu gibi eksenin de altındadır. */
export function ConfidenceDistribution({ claims, height = 72, className }: { claims: AxisClaim[]; height?: number; className?: string }) {
  const bins = Array.from({ length: BINS }, () => ({}) as Partial<Record<KnowledgeState, number>>);
  const below = new Array<number>(BINS).fill(0);
  for (const c of claims) {
    const i = Math.min(BINS - 1, Math.floor(c.confidence * BINS));
    if (c.knowledge_state === "CONTRADICTED") below[i] += 1;
    else bins[i][c.knowledge_state] = (bins[i][c.knowledge_state] ?? 0) + 1;
  }
  const totals = bins.map((b) => Object.values(b).reduce((a, n) => a + n, 0));
  const max = Math.max(1, ...totals, ...below);
  const contradicted = below.reduce((a, n) => a + n, 0);
  // Az kayıtta her iddia tek bir kare, çok kayıtta sütun: ölçek en yüksek sütuna göre.
  const unit = Math.min(8, height / max);
  const strong = claims.filter((c) => c.confidence >= SUPPORTED_THRESHOLD && c.knowledge_state !== "CONTRADICTED").length;

  return (
    <div
      role="img"
      aria-label={`${claims.length} iddianın güven dağılımı: ${strong} tanesi 0,45 eşiğinin üstünde, ${contradicted} tanesi çelişkili.`}
      className={className}
    >
      <ConfidenceScale>
        <div className="flex items-end gap-px" style={{ height }}>
          {bins.map((b, i) => (
            <div key={i} className="flex flex-1 flex-col-reverse">
              {CONFIDENCE_ORDER.map((s) =>
                b[s] ? <span key={s} style={{ height: Math.max(2, b[s] * unit), backgroundColor: CONFIDENCE_COLOR_VAR[s] }} /> : null
              )}
            </div>
          ))}
        </div>
        {contradicted > 0 && (
          <div className="absolute inset-x-0 flex gap-px" style={{ top: height + 1 }}>
            {below.map((n, i) => (
              <span
                key={i}
                className="flex-1"
                style={n ? { height: Math.min(10, Math.max(3, n * unit)), backgroundColor: CONFIDENCE_COLOR_VAR.CONTRADICTED } : undefined}
              />
            ))}
          </div>
        )}
      </ConfidenceScale>
    </div>
  );
}

/** Tek iddianın eksendeki yeri. `parts` verilirse puanı oluşturan katkılar uç uca dizilir;
 * `projected` önerilen bağ kurulursa varılacak yerdir. */
export function ConfidenceRuler({
  state,
  confidence,
  parts,
  projected,
  labels = true,
  className,
}: {
  state: KnowledgeState;
  confidence: number;
  parts?: { key: string; value: number }[];
  projected?: number | null;
  labels?: boolean;
  className?: string;
}) {
  const color = CONFIDENCE_COLOR_VAR[state];
  const offsets = (parts ?? []).map((_, i, all) => all.slice(0, i).reduce((a, p) => a + p.value, 0));
  return (
    <div
      role="img"
      aria-label={`Güven ${fmtScore(confidence)}, ${CONFIDENCE_LABEL_TR[state]}${projected != null ? `; öneri uygulanırsa ${fmtScore(projected)}` : ""}`}
      className={cn("pt-5", className)}
    >
      <ConfidenceScale labels={labels}>
        <div className="relative h-2.5">
          {parts?.length ? (
            parts.map((p, i) =>
              p.value > 0 ? (
                <span
                  key={p.key}
                  className="absolute bottom-0 h-2 border-r border-background"
                  style={{ left: pct(offsets[i]), width: pct(p.value), backgroundColor: color, opacity: 1 - i * 0.17 }}
                />
              ) : null
            )
          ) : (
            <span className="absolute bottom-0 left-0 h-1.5" style={{ width: pct(confidence), backgroundColor: color }} />
          )}
          {projected != null && projected > confidence && (
            <span
              className="absolute bottom-0 h-1.5 border-y border-r border-dashed border-text-secondary"
              style={{ left: pct(confidence), width: pct(projected - confidence) }}
            />
          )}
          <span className="absolute bottom-2.5 -translate-x-1/2" style={{ left: pct(confidence) }}>
            <svg width="11" height="8" viewBox="0 0 11 8">
              <path d="M0 0h11L5.5 8z" fill="var(--text-primary)" />
            </svg>
          </span>
        </div>
      </ConfidenceScale>
    </div>
  );
}

/** Güven yelpazesi süzgeci: her durum kaç kayıt taşıdığını söyler. */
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
    <div role="group" aria-label="Güven durumuna göre süz" className={cn("flex flex-wrap gap-x-1 gap-y-1", className)}>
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
              "inline-flex h-7 items-center gap-1.5 rounded-md border px-2 font-display text-[0.8125rem] font-medium transition-colors",
              on ? "border-primary text-foreground" : "border-transparent text-text-secondary hover:bg-line/60 hover:text-foreground"
            )}
          >
            <span aria-hidden className="size-2" style={{ backgroundColor: CONFIDENCE_COLOR_VAR[state] }} />
            {CONFIDENCE_LABEL_TR[state]}
            {n != null && <span className="text-text-tertiary tabular-nums">{n}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** İddia satırı: her listede aynı düzen (metin, künye, güven). */
export function ClaimLine({
  id,
  text,
  state,
  confidence,
  meta,
  superseded,
  children,
}: {
  id: string;
  text: string;
  state: KnowledgeState;
  confidence: number;
  meta?: React.ReactNode;
  superseded?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5 py-3">
      <div className="flex flex-col gap-x-6 gap-y-1 sm:flex-row sm:items-start sm:justify-between">
        <Link
          href={`/claims/view?id=${encodeURIComponent(id)}`}
          className={cn("min-w-0 leading-snug text-pretty break-words hover:underline hover:decoration-line-strong hover:underline-offset-3", superseded ? "text-text-tertiary line-through" : "text-foreground")}
        >
          {text}
        </Link>
        <ConfidenceBadge state={state} confidence={confidence} className="shrink-0" />
      </div>
      {meta && <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem] text-text-tertiary">{meta}</div>}
      {children}
    </div>
  );
}

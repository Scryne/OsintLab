"use client";

import Link from "next/link";
import { api } from "@/lib/api";
import { fileName, fmtScore } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import type { PartKey } from "@/lib/types";
import { PARTS } from "@/lib/basis";
import { archiveStatusLabel } from "@/lib/labels";
import { ProvenanceBlock } from "@/components/provenance/provenance-label";
import { ConfidenceBadge } from "@/components/provenance/confidence";
import { Dolgu, ScoreBar } from "@/components/provenance/score-bar";
import { Disclosure } from "@/components/ui/disclosure";
import { ErrorState } from "@/components/ui/state";
import { Skeleton } from "@/components/ui/skeleton";

const EMPTY: Partial<Record<PartKey, string>> = {
  independence: "ikinci, bağımsız bir kaynak yok",
  evidence: "bağlı belge yok",
  corroboration: "doğrulayan iddia yok",
};

/** Bir eksiği kapatmanın puana katkısı (`backend/app/confidence.py` doygunlukları: 2 kök, 3 belge, 3 iddia). */
const NEXT_STEP: { key: PartKey; gain: number; say: string }[] = [
  { key: "independence", gain: 0.25 / 2 + 0.15 / 3, say: "Bağımsız bir kaynağın aynı şeyi söylemesi" },
  { key: "evidence", gain: 0.2 / 3, say: "Bir belge" },
];

/** Puanın hesabı: üstte çubuk (sayfada zaten varsa kapatılır), altında her parçanın ne kadar kattığı, tavanı ve nedeni. Altında
 * doğrulayan iddialar ve sayılan kanıtlar. */
export function ConfidenceExplain({ claimId, cubuk = true }: { claimId: string; cubuk?: boolean }) {
  const { data, error, loading, reload } = useApi(() => api.claims.explain(claimId), [claimId]);
  if (loading && !data) return <Skeleton className="h-52 w-full" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;
  const parts = Object.fromEntries(PARTS.map((p) => [p.key, data[p.key] * data.weights[p.key]])) as Record<PartKey, number>;
  const sum = PARTS.reduce((a, p) => a + parts[p.key], 0);
  const lost = sum - data.confidence;
  const next = NEXT_STEP.filter((n) => data[n.key] < 1);

  return (
    <div className="flex flex-col gap-6">
      <div className="max-w-2xl">
        {cubuk && <ScoreBar esikler confidence={data.confidence} basis={{ parts }} contradicted={data.knowledge_state === "CONTRADICTED"} className="h-3 w-full" />}
        <table className="mt-2 w-full text-base tabular-nums">
          <caption className="sr-only">Güven puanının hesabı</caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">Bileşen</th>
              <th scope="col">Değer ve ağırlık</th>
              <th scope="col">Katkı ve tavanı</th>
            </tr>
          </thead>
          <tbody>
            {PARTS.map((p) => (
              <tr key={p.key} className="align-top">
                <th scope="row" className="py-2 text-left font-normal">
                  <span className="flex items-center gap-2.5 font-medium">
                    <Dolgu kind={parts[p.key] > 0 ? p.key : "eksik"} />
                    {p.label}
                  </span>
                  {data[p.key] === 0 && EMPTY[p.key] && <span className="mt-0.5 ml-5 block text-sm text-text-tertiary">{EMPTY[p.key]}</span>}
                </th>
                <td className="py-2 text-right text-sm leading-6 text-text-tertiary max-sm:hidden">
                  {fmtScore(data[p.key])} × {fmtScore(data.weights[p.key])}
                </td>
                <td className="py-2 pl-4 text-right whitespace-nowrap">
                  <span className="font-semibold">+{fmtScore(parts[p.key])}</span> <span className="text-text-tertiary">/ {fmtScore(p.max)}</span>
                </td>
              </tr>
            ))}
            {lost > 0.005 && (
              <tr className="align-top text-confidence-contradicted-text">
                <th scope="row" colSpan={2} className="py-2 text-left font-medium">
                  <span className="flex items-center gap-2.5">
                    <Dolgu kind="karsi" />
                    Çürüten kanıt
                  </span>
                </th>
                <td className="py-2 pl-4 text-right font-semibold">−{fmtScore(lost)}</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="border-t border-line-strong/60">
              <th scope="row" className="pt-3 text-left font-medium">
                Güven puanı
              </th>
              <td className="max-sm:hidden" />
              <td className="pt-2 pl-4 text-right text-xl font-semibold">{fmtScore(data.confidence)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      {next.length > 0 && data.confidence < 0.85 && (
        <p className="max-w-prose leading-relaxed text-pretty text-text-secondary">
          {next.map((n) => `${n.say} en çok +${fmtScore(n.gain * (sum > 0 ? data.confidence / sum : 1))} ekler.`).join(" ")}
        </p>
      )}

      {data.corroborated_by.length > 0 && (
        <div>
          <h3 className="flex items-center gap-2.5 font-medium">
            <Dolgu kind="corroboration" /> Doğrulayan iddialar
          </h3>
          <ul className="mt-1 divide-y divide-line">
            {data.corroborated_by.map((c) => (
              <li key={c.claim_id} className="flex flex-col gap-1 py-2">
                <Link href={`/claims/view?id=${encodeURIComponent(c.claim_id)}`} className="leading-snug text-pretty hover:underline">
                  {c.text.split("\n")[0]}
                </Link>
                <span className="flex flex-wrap items-center gap-x-3 text-sm wrap-anywhere text-text-tertiary">
                  <ConfidenceBadge claimId={c.claim_id} state={c.knowledge_state} confidence={c.confidence} />
                  {c.source_name}
                  {!c.counts_for_independence && (
                    <span className="text-priority-high-text">bağımsız sayılmadı: sayılmış bir kaynakla aynı kökten</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {data.evidence_from.length > 0 && (
        <div>
          <h3 className="flex items-center gap-2.5 font-medium">
            <Dolgu kind="evidence" /> Sayılan kanıtlar
          </h3>
          <ul className="mt-1 divide-y divide-line">
            {data.evidence_from.map((e) => (
              <li key={e.evidence_id} className="flex flex-wrap items-center gap-x-3 py-2 text-sm wrap-anywhere text-text-secondary">
                <span className="break-all text-foreground">{fileName(e.file_path) || e.evidence_type}</span>
                {e.archive_status && <span>{archiveStatusLabel(e.archive_status)}</span>}
                {e.content_hash && <span className="font-mono text-xs text-text-tertiary">sha256:{e.content_hash.slice(0, 12)}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function ConfidenceExplainDisclosure({ claimId }: { claimId: string }) {
  return (
    <Disclosure label="Bu puan nereden geliyor?">
      <ProvenanceBlock type="SYSTEM_INFERENCE">
        <ConfidenceExplain claimId={claimId} />
      </ProvenanceBlock>
    </Disclosure>
  );
}

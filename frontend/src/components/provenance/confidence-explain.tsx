"use client";

import Link from "next/link";
import { api } from "@/lib/api";
import { fileName, fmtScore } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import type { ClaimExplain } from "@/lib/types";
import { archiveStatusLabel } from "@/lib/labels";
import { ProvenanceBlock } from "@/components/provenance/provenance-label";
import { ConfidenceBadge, ConfidenceRuler } from "@/components/provenance/confidence";
import { Disclosure } from "@/components/ui/disclosure";
import { ErrorState } from "@/components/ui/state";
import { Skeleton } from "@/components/ui/skeleton";

type PartKey = keyof ClaimExplain["weights"];

const PARTS: { key: PartKey; label: string; empty: string }[] = [
  { key: "source_quality", label: "Kaynak", empty: "" },
  { key: "independence", label: "Bağımsızlık", empty: "ikinci, bağımsız bir kaynak yok" },
  { key: "evidence", label: "Kanıt", empty: "bağlı kanıt yok" },
  { key: "corroboration", label: "Doğrulama", empty: "doğrulayan iddia yok" },
];

/** Puanın hesabı: eksende uç uca dizilen dört katkı, altında aynı hesabın satırları, doğrulayan
 * iddialar ve kanıtlar. */
export function ConfidenceExplain({ claimId }: { claimId: string }) {
  const { data, error, loading, reload } = useApi(() => api.claims.explain(claimId), [claimId]);
  if (loading && !data) return <Skeleton className="h-40 w-full" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;
  const part = (k: PartKey) => data[k] * data.weights[k];

  return (
    <div className="flex flex-col gap-6">
      <ConfidenceRuler
        state={data.knowledge_state}
        confidence={data.confidence}
        parts={PARTS.map((p) => ({ key: p.key, value: part(p.key) }))}
      />
      <table className="w-full max-w-xl text-sm tabular-nums">
        <caption className="sr-only">Güven puanının hesabı</caption>
        <thead>
          <tr className="border-b border-line text-left">
            <th scope="col" className="field-label py-1.5 font-medium">Bileşen</th>
            <th scope="col" className="field-label py-1.5 text-right font-medium">Değer</th>
            <th scope="col" className="field-label py-1.5 text-right font-medium">Ağırlık</th>
            <th scope="col" className="field-label py-1.5 text-right font-medium">Katkı</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {PARTS.map((p) => (
            <tr key={p.key}>
              <th scope="row" className="py-1.5 text-left font-normal">
                {p.label}
                {data[p.key] === 0 && p.empty && <span className="ml-2 text-[0.8125rem] text-text-tertiary">{p.empty}</span>}
              </th>
              <td className="py-1.5 text-right text-text-secondary">{fmtScore(data[p.key])}</td>
              <td className="py-1.5 text-right text-text-secondary">× {fmtScore(data.weights[p.key])}</td>
              <td className="py-1.5 text-right">{fmtScore(part(p.key))}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-line-strong">
            <th scope="row" colSpan={3} className="py-1.5 text-left font-medium">
              Güven puanı
            </th>
            <td className="py-1.5 text-right font-medium">{fmtScore(data.confidence)}</td>
          </tr>
        </tfoot>
      </table>

      {data.corroborated_by.length > 0 && (
        <div>
          <h3 className="field-label">Doğrulayan iddialar</h3>
          <ul className="mt-1 divide-y divide-line">
            {data.corroborated_by.map((c) => (
              <li key={c.claim_id} className="flex flex-col gap-1 py-2">
                <Link href={`/claims/view?id=${encodeURIComponent(c.claim_id)}`} className="leading-snug text-pretty hover:underline">
                  {c.text.split("\n")[0]}
                </Link>
                <span className="flex flex-wrap items-center gap-x-3 text-[0.8125rem] text-text-tertiary">
                  <ConfidenceBadge state={c.knowledge_state} confidence={c.confidence} />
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
          <h3 className="field-label">Sayılan kanıtlar</h3>
          <ul className="mt-1 divide-y divide-line">
            {data.evidence_from.map((e) => (
              <li key={e.evidence_id} className="flex flex-wrap items-center gap-x-3 py-2 text-[0.8125rem] text-text-secondary">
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

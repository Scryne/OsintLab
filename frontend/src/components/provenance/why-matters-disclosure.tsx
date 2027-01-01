"use client";

import Link from "next/link";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { Disclosure } from "@/components/ui/disclosure";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/state";
import type { WhyMattersReason } from "@/lib/types";
import { ProvenanceBlock } from "@/components/provenance/provenance-label";

/**
 * Q12 — "Why This Matters" kural+graph tabanlı gerekçe, backend'de LLM çağırmadan üretiliyor
 * (bkz. backend/app/recall.py). Bu yüzden Q15 etiketlemesinde SYSTEM_INFERENCE: sistemin
 * kendi çıkarımı, ham kaynak metni değil.
 */
/** `detail` gevşek tipli (Record<string, unknown>) — çelişki listesini güvenle çıkarır. */
function contradictingClaims(reason: WhyMattersReason): { id: string; excerpt: string }[] {
  const raw = reason.detail?.contradicting_claims;
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (c): c is { id: string; excerpt: string } =>
      typeof c === "object" && c !== null && typeof (c as { id?: unknown }).id === "string"
  );
}

export function WhyMatters({ claimId }: { claimId: string }) {
  const { data, error, loading, reload } = useApi(() => api.claims.whyMatters(claimId), [claimId]);
  if (loading && !data) return <Skeleton className="h-12 w-full" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data?.reasons.length) return <p className="text-text-secondary">Bu iddiayı öne çıkaran bir gerekçe yok.</p>;
  return (
    <ProvenanceBlock type="SYSTEM_INFERENCE">
      <ul className="flex flex-col gap-1.5 wrap-anywhere">
      {data.reasons.map((reason) => (
        <li key={`${reason.code}-${reason.text}`}>
          {reason.text}
          {reason.code === "CONTRADICTED" && contradictingClaims(reason).length > 0 && (
            <ul className="mt-1.5 flex flex-col gap-1 text-sm">
              {contradictingClaims(reason).map((c) => (
                <li key={c.id}>
                  <Link href={`/claims/view?id=${encodeURIComponent(c.id)}`} className="link text-text-secondary">
                    {c.excerpt}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </li>
      ))}
      </ul>
    </ProvenanceBlock>
  );
}

export function WhyMattersDisclosure({ claimId }: { claimId: string }) {
  return (
    <Disclosure label="Neden önemli?">
      <WhyMatters claimId={claimId} />
    </Disclosure>
  );
}

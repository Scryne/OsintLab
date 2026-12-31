"use client";

import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { firstLine, fmtDate, hostOf, restLines } from "@/lib/format";
import type { KnowledgeState } from "@/lib/types";
import { RawText } from "@/components/desk/page";
import { EvidenceLinkDialog } from "@/components/forms/evidence-link-dialog";
import { Puan } from "@/components/provenance/confidence";
import { Savak } from "@/components/havza/savak";
import { useBasis } from "@/lib/basis";
import { ConfidenceExplain } from "@/components/provenance/confidence-explain";
import { WhyMattersDisclosure } from "@/components/provenance/why-matters-disclosure";
import { Disclosure } from "@/components/ui/disclosure";

export interface ClaimRecordData {
  id: string;
  text: string;
  knowledge_state: KnowledgeState;
  confidence: number;
  created_at: string;
  /** Yayın tarihi; kayıt tarihi değil. */
  valid_from?: string | null;
  source_id?: string | null;
  source_name?: string | null;
  source_url?: string | null;
  superseded_by_claim_id?: string | null;
  via_entity_name?: string | null;
}

/** Varlık ve olay sayfasında bir iddia: metni, dayanağı ve puanının hesabı yerinde açılır. */
export function ClaimRecord({ claim, onChanged, action }: { claim: ClaimRecordData; onChanged: () => void; action?: React.ReactNode }) {
  const body = restLines(claim.text);
  const basis = useBasis([claim]);
  const old = !!claim.superseded_by_claim_id;
  return (
    <li className="flex items-start gap-4 py-4">
      <Savak confidence={claim.confidence} basis={basis.get(claim.id)} contradicted={claim.knowledge_state === "CONTRADICTED"} className="h-16 w-7" />
      <div className="min-w-0 flex-1">
      <div className="flex items-start justify-between gap-x-6 gap-y-2">
        <div className="min-w-0 flex-1">
        <Link
          href={`/claims/view?id=${encodeURIComponent(claim.id)}`}
          className={`leading-snug font-medium text-pretty wrap-anywhere hover:underline hover:decoration-line-strong hover:underline-offset-3 ${old ? "text-text-secondary" : ""}`}
        >
          {firstLine(claim.text, 400)}
        </Link>
      <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-tertiary">
        {claim.source_name &&
          (claim.source_id ? (
            <Link href={`/sources/${claim.source_id}`} className="text-text-secondary hover:text-foreground hover:underline">
              {claim.source_name}
            </Link>
          ) : (
            <span>{claim.source_name}</span>
          ))}
        {claim.source_url && (
          <a href={claim.source_url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 hover:text-foreground">
            {hostOf(claim.source_url)}
            <ExternalLink aria-hidden className="size-3" />
          </a>
        )}
        <span>{fmtDate(claim.valid_from ?? claim.created_at)}</span>
        {claim.via_entity_name && <span>aynı varlık olan {claim.via_entity_name} kaydından</span>}
        {old && <span className="text-text-secondary">yerini daha yeni bir iddia aldı</span>}
      </p>
        </div>
        <Puan state={claim.knowledge_state} confidence={claim.confidence} />
      </div>
      <div className="mt-2 flex flex-wrap items-start gap-x-5 gap-y-2">
        {body && (
          <Disclosure label="Metnin tamamı" className="open-wide">
            <RawText className="max-h-96 overflow-y-auto">{body}</RawText>
          </Disclosure>
        )}
        <Disclosure label={old ? "Kapanmadan önceki hesabı" : "Puanın hesabı"} className="open-wide">
          <ConfidenceExplain claimId={claim.id} />
        </Disclosure>
        <WhyMattersDisclosure claimId={claim.id} />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <EvidenceLinkDialog claimId={claim.id} onLinked={onChanged} />
          {action}
        </div>
      </div>
      </div>
    </li>
  );
}

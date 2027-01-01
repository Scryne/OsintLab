"use client";

import { useCallback, useState } from "react";
import { api } from "@/lib/api";
import { fmtPercent } from "@/lib/format";
import type { Claim } from "@/lib/types";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { ClaimPicker } from "@/components/forms/pickers";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

type Result = Awaited<ReturnType<typeof api.sources.detectLineage>>;

/** Kararın neye dayandığı (`backend/app/lineage.py`). */
const METHOD: Record<string, string> = {
  HYBRID: "metin benzerliği ve ortak ajans atfı birlikte",
  TEXT_SIMILARITY: "metin benzerliği",
  AGENCY_ATTRIBUTION: "ortak ajans atfı",
};

/** İki haber birbirinden mi türemiş? Ham benzerlik de gösterilir: yeniden yazılmış bir türetme
 * sıfıra yakın çıkar ve kararı insan verir. */
export function LineageDetectDialog({ onDetected }: { onDetected: () => void }) {
  return (
    <FormDialog
      wide
      trigger={<Button variant="outline">Türetme sına</Button>}
      title="Bu iki haber birbirinden mi türemiş?"
      description="İki iddianın metnini ve ajans atıflarını karşılaştırır. Türetme bulunursa kaynaklarının arasına köken bağı kurulur."
    >
      <Body onDetected={onDetected} />
    </FormDialog>
  );
}

function Body({ onDetected }: { onDetected: () => void }) {
  const toast = useToast();
  const [a, setA] = useState<string | null>(null);
  const [b, setB] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const rankA = useCallback((c: Claim) => (c.id === b ? null : { order: 0 }), [b]);
  const rankB = useCallback((c: Claim) => (c.id === a ? null : { order: 0 }), [a]);
  return (
    <DialogForm
      submitLabel="Karşılaştır"
      busyLabel="Karşılaştırılıyor…"
      ready={!!a && !!b}
      onSubmit={async () => {
        const res = await api.sources.detectLineage(a as string, b as string);
        setResult(res);
        if (res.edge_created) {
          toast("Türetme bulundu, köken bağı kuruldu.", "success");
          onDetected();
        }
        return false;
      }}
    >
      <Field id="turetme-a" label="Birinci iddia">
        <ClaimPicker id="turetme-a" value={a} onChange={(v) => (setA(v), setResult(null))} rank={rankA} />
      </Field>
      <Field id="turetme-b" label="İkinci iddia">
        <ClaimPicker id="turetme-b" value={b} onChange={(v) => (setB(v), setResult(null))} rank={rankB} />
      </Field>
      {result && (
        <div role="status" className="tas rounded-lg px-4 py-3 leading-relaxed text-text-secondary">
          <p className="text-foreground">
            {result.edge_created ? "Türetilmiş: kaynakların arasına köken bağı kuruldu." : result.is_derived ? "Türetilmiş görünüyor, köken bağı zaten vardı." : "Türetme izi yok."}
          </p>
          <p className="mt-1">
            Metin benzerliği {fmtPercent(result.similarity)}.{result.shared_agencies.length > 0 && ` Ortak ajans atfı: ${result.shared_agencies.join(", ")}.`}
          </p>
          {METHOD[result.method] && <p className="mt-1">Dayanağı: {METHOD[result.method]}.</p>}
          {!result.is_derived && <p className="mt-1">Aynı haberi kendi cümleleriyle yazan bir türev de düşük çıkar. Eminsen bağı kaynağın sayfasından elle kur.</p>}
        </div>
      )}
    </DialogForm>
  );
}

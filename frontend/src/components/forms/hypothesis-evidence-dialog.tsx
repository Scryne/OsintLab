"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { statusLabel } from "@/lib/labels";
import { useEvidenceSource } from "@/components/forms/evidence-source";
import { DialogForm, FormDialog } from "@/components/forms/form-dialog";
import { StanceField } from "@/components/forms/stance-field";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

type Stance = "SUPPORTS" | "WEAKENS" | "REFUTES";
const STANCES: Record<Stance, string> = { SUPPORTS: "Hipotezi destekliyor", WEAKENS: "Hipotezi zayıflatıyor", REFUTES: "Hipotezi çürütüyor" };

type Props = { hypothesisId: string; onLinked: () => void };

export function HypothesisEvidenceDialog(props: Props) {
  return (
    <FormDialog
      trigger={
        <Button size="sm" variant="outline">
          Kanıt bağla
        </Button>
      }
      title="Hipoteze kanıt bağla"
      description="Hipotezin durumunu sen seçmezsin; bağlı kanıtların yönünden hesaplanır."
    >
      <Body {...props} />
    </FormDialog>
  );
}

function Body({ hypothesisId, onLinked }: Props) {
  const toast = useToast();
  const evidence = useEvidenceSource();
  const [stance, setStance] = useState<Stance>("SUPPORTS");
  return (
    <DialogForm
      submitLabel="Kanıtı bağla"
      busyLabel="Bağlanıyor…"
      ready={evidence.ready}
      onSubmit={async () => {
        const h = await api.investigations.linkHypothesisEvidence(hypothesisId, await evidence.resolve(), stance);
        toast(`Kanıt bağlandı. Hipotezin durumu: ${statusLabel("hypothesis", h.status)}.`, "success");
        onLinked();
      }}
    >
      {evidence.fields}
      <StanceField id="hipotez-yon" value={stance} onChange={setStance} options={STANCES} />
    </DialogForm>
  );
}

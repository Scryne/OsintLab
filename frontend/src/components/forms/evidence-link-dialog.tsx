"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { useEvidenceSource } from "@/components/forms/evidence-source";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { ClaimPicker } from "@/components/forms/pickers";
import { StanceField } from "@/components/forms/stance-field";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

type Stance = "SUPPORTS" | "CONTRADICTS";
const STANCES: Record<Stance, string> = { SUPPORTS: "İddiayı destekliyor", CONTRADICTS: "İddiayı çürütüyor" };
const STANCE_HINT = "Destekleyen kanıt puanı yükseltir, çürüten düşürür. Puan hemen yeniden hesaplanır.";
const DONE: Record<Stance, string> = { SUPPORTS: "Kanıt, iddiayı destekleyen olarak bağlandı.", CONTRADICTS: "Kanıt, iddiayı çürüten olarak bağlandı." };

/** İddianın sayfasından: bu iddiaya hangi kanıt? */
export function EvidenceLinkDialog({ claimId, onLinked }: { claimId: string; onLinked: () => void }) {
  return (
    <FormDialog
      trigger={
        <Button size="sm" variant="outline">
          Kanıt bağla
        </Button>
      }
      title="Bu iddiaya kanıt bağla"
      description="Kanıt, iddianın dayandığı somut dosya ya da kayıttır: belge, görüntü, arşiv kopyası."
    >
      <ToClaim claimId={claimId} onLinked={onLinked} />
    </FormDialog>
  );
}

function ToClaim({ claimId, onLinked }: { claimId: string; onLinked: () => void }) {
  const toast = useToast();
  const evidence = useEvidenceSource();
  const [stance, setStance] = useState<Stance>("SUPPORTS");
  return (
    <DialogForm
      submitLabel="Kanıtı bağla"
      busyLabel="Bağlanıyor…"
      ready={evidence.ready}
      onSubmit={async () => {
        await api.evidence.linkToClaim(await evidence.resolve(), claimId, stance);
        toast(DONE[stance], "success");
        onLinked();
      }}
    >
      {evidence.fields}
      <StanceField id="kanit-yon" value={stance} onChange={setStance} options={STANCES} hint={STANCE_HINT} />
    </DialogForm>
  );
}

/** Kanıt Kasası'ndan: bu kanıt hangi iddiaya? Aynı bağı ters yönden kurar. */
export function EvidenceClaimLinkDialog({ evidenceId, onLinked }: { evidenceId: string; onLinked: () => void }) {
  return (
    <FormDialog
      wide
      trigger={
        <Button size="sm" variant="outline">
          İddiaya bağla
        </Button>
      }
      title="Bu kanıtı bir iddiaya bağla"
      description="Kanıtın iddiayı desteklediğini mi çürüttüğünü mü sen söylersin."
    >
      <FromVault evidenceId={evidenceId} onLinked={onLinked} />
    </FormDialog>
  );
}

function FromVault({ evidenceId, onLinked }: { evidenceId: string; onLinked: () => void }) {
  const toast = useToast();
  const [claimId, setClaimId] = useState<string | null>(null);
  const [stance, setStance] = useState<Stance>("SUPPORTS");
  return (
    <DialogForm
      submitLabel="İddiaya bağla"
      busyLabel="Bağlanıyor…"
      ready={!!claimId}
      onSubmit={async () => {
        await api.evidence.linkToClaim(evidenceId, claimId as string, stance);
        toast(DONE[stance], "success");
        onLinked();
      }}
    >
      <Field id="kasa-iddia" label="İddia">
        <ClaimPicker id="kasa-iddia" value={claimId} onChange={setClaimId} />
      </Field>
      <StanceField id="kasa-yon" value={stance} onChange={setStance} options={STANCES} hint={STANCE_HINT} />
    </DialogForm>
  );
}

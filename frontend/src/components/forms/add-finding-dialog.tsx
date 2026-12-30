"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { Consequence, DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { ClaimPicker } from "@/components/forms/pickers";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

type Props = { investigationId: string; onAdded: () => void };

export function AddFindingDialog(props: Props) {
  return (
    <FormDialog
      wide
      trigger={
        <Button size="sm" variant="outline">
          Bulgu ekle
        </Button>
      }
      title="Soruşturmaya bulgu ekle"
      description="Araştırma sorusunu cevaplayan iddiayı bulgu olarak işaretler."
    >
      <Body {...props} />
    </FormDialog>
  );
}

function Body({ investigationId, onAdded }: Props) {
  const toast = useToast();
  const [claimId, setClaimId] = useState<string | null>(null);
  return (
    <DialogForm
      submitLabel="Bulgu olarak ekle"
      busyLabel="Ekleniyor…"
      ready={!!claimId}
      onSubmit={async () => {
        await api.investigations.addFinding(investigationId, claimId as string);
        toast("Bulgu eklendi.", "success");
        onAdded();
      }}
    >
      <Field id="bulgu-iddia" label="İddia">
        <ClaimPicker id="bulgu-iddia" value={claimId} onChange={setClaimId} />
      </Field>
      <Consequence>Soruşturma kapanınca yalnızca Doğrulandı ve üstü bulgular kalıcı bilgiye yükselir.</Consequence>
    </DialogForm>
  );
}

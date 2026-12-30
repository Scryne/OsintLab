"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { EntityPicker } from "@/components/forms/pickers";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

type Props = { entityId: string; onSuggested: () => void };

/** Adları birbirine benzemeyen aynı aktör (tehdit gruplarında sık) otomatik tespitten kaçar. */
export function SameAsManualDialog(props: Props) {
  return (
    <FormDialog
      trigger={
        <Button size="sm" variant="outline">
          Elle eşleştir
        </Button>
      }
      title="Aynı varlığın başka bir kaydı"
      description="Otomatik tespit ad benzerliğine bakar; adları benzemeyen kayıtları buradan eşleştir."
    >
      <Body {...props} />
    </FormDialog>
  );
}

function Body({ entityId, onSuggested }: Props) {
  const toast = useToast();
  const [otherId, setOtherId] = useState<string | null>(null);
  return (
    <DialogForm
      submitLabel="Öneri olarak ekle"
      busyLabel="Ekleniyor…"
      ready={!!otherId}
      onSubmit={async () => {
        await api.entities.suggestSameAs(entityId, otherId as string);
        toast("Öneri eklendi, onayını bekliyor.", "success");
        onSuggested();
      }}
    >
      <Field id="ayni-varlik" label="Aynı olduğu varlık" hint="Öneri onay bekleyenlere düşer. Kayıtlar birleştirilmez.">
        <EntityPicker id="ayni-varlik" value={otherId} onChange={setOtherId} exclude={[entityId]} />
      </Field>
    </DialogForm>
  );
}

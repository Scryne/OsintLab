"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import type { Entity } from "@/lib/types";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

type Props = { entity: Entity; onSaved: () => void };

export function EntityAliasesDialog(props: Props) {
  return (
    <FormDialog
      trigger={
        <Button size="sm" variant="outline">
          Diğer adlar
        </Button>
      }
      title={`${props.entity.name}: diğer adlar`}
      description="Metinlerde bu adlar da aranır; olası eşleşme tespiti de bunlara bakar."
    >
      <Body {...props} />
    </FormDialog>
  );
}

function Body({ entity, onSaved }: Props) {
  const toast = useToast();
  const [value, setValue] = useState(entity.aliases.join(", "));
  return (
    <DialogForm
      submitLabel="Adları kaydet"
      onSubmit={async () => {
        const aliases = value.split(",").map((a) => a.trim()).filter(Boolean);
        await api.entities.update(entity.id, { entity_type: entity.entity_type, name: entity.name, aliases });
        toast(aliases.length ? `${aliases.length} diğer ad kaydedildi.` : "Diğer adlar temizlendi.", "success");
        onSaved();
      }}
    >
      <Field id="diger-adlar" label="Diğer adlar" hint="Virgülle ayır. Örnek: APT28, Fancy Bear, Sofacy">
        <Input id="diger-adlar" value={value} onChange={(e) => setValue(e.target.value)} />
      </Field>
    </DialogForm>
  );
}

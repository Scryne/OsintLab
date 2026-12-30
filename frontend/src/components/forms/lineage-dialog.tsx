"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import type { Source } from "@/lib/types";
import { Consequence, DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { SourcePicker } from "@/components/forms/pickers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

type Props = { source: Source; linked: string[]; onChanged: () => void };

/** Elle köken bağı: otomatik tespit yalnız metni kopyalayan yayıncıda çalışır, yeniden yazılanı kaçırır. */
export function LineageDialog(props: Props) {
  return (
    <FormDialog
      trigger={
        <Button size="sm" variant="outline">
          Köken bağı kur
        </Button>
      }
      title={`${props.source.name} nereden aktarıyor?`}
      description="Bu kaynağın haberi aldığı kaynağı seç."
    >
      <Body {...props} />
    </FormDialog>
  );
}

function Body({ source, linked, onChanged }: Props) {
  const toast = useToast();
  const [upstreamId, setUpstreamId] = useState<string | null>(null);
  const [note, setNote] = useState("");
  return (
    <DialogForm
      submitLabel="Köken bağını kur"
      busyLabel="Kuruluyor…"
      ready={!!upstreamId}
      onSubmit={async () => {
        const res = await api.sources.linkDerivedFrom(source.id, { upstream_source_id: upstreamId as string, note: note.trim() || null });
        toast(`Köken bağı kuruldu, ${res.recomputed_claims} iddia yeniden hesaplandı.`, "success");
        onChanged();
      }}
    >
      <Field id="koken-kaynak" label="Aktardığı kaynak">
        <SourcePicker id="koken-kaynak" value={upstreamId} onChange={setUpstreamId} exclude={[source.id, ...linked]} />
      </Field>
      <Field id="koken-not" label="Gerekçe" optional>
        <Input id="koken-not" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Örnek: haberde orijinal kaynağa atıf var" />
      </Field>
      <Consequence>İki kaynak artık birbirinin bağımsız tanığı sayılmaz; aralarındaki doğrulamalar puan vermez.</Consequence>
    </DialogForm>
  );
}

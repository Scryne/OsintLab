"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { firstLine } from "@/lib/format";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { SourcePicker } from "@/components/forms/pickers";
import { SearchablePicker } from "@/components/forms/searchable-picker";
import { Button } from "@/components/ui/button";
import { Disclosure } from "@/components/ui/disclosure";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";

type Props = {
  aboutEntityId?: string;
  aboutEventId?: string;
  /** Aynı kaydın iddiaları: doğrulama, çelişki ve yerine geçme bunlar arasından seçilir. */
  relatedClaims: { id: string; text: string }[];
  onCreated: () => void;
};

export function NewClaimDialog(props: Props) {
  return (
    <FormDialog
      wide
      trigger={<Button size="sm">Yeni iddia</Button>}
      title="Yeni iddia"
      description="Güven puanını sen girmezsin; kaynağın güvenilirliğinden, doğrulayan iddialardan ve kanıttan hesaplanır."
    >
      <Body {...props} />
    </FormDialog>
  );
}

function Body({ aboutEntityId, aboutEventId, relatedClaims, onCreated }: Props) {
  const toast = useToast();
  const [text, setText] = useState("");
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [corroborates, setCorroborates] = useState<string[]>([]);
  const [contradicts, setContradicts] = useState<string[]>([]);
  const [supersedes, setSupersedes] = useState<string | null>(null);
  const items = relatedClaims.map((c) => ({ id: c.id, label: firstLine(c.text, 140) }));

  return (
    <DialogForm
      submitLabel="İddiayı ekle"
      busyLabel="Ekleniyor…"
      ready={!!text.trim() && !!sourceId}
      onSubmit={async () => {
        await api.claims.create({
          text: text.trim(),
          source_id: sourceId as string,
          about_entity_id: aboutEntityId ?? null,
          about_event_id: aboutEventId ?? null,
          corroborates,
          contradicts,
          supersedes,
        });
        toast("İddia eklendi.", "success");
        onCreated();
      }}
    >
      <Field id="iddia-metin" label="Ne iddia ediliyor?">
        <Textarea id="iddia-metin" value={text} onChange={(e) => setText(e.target.value)} rows={3} />
      </Field>
      <Field id="iddia-kaynak" label="Kim söylüyor?">
        <SourcePicker id="iddia-kaynak" value={sourceId} onChange={setSourceId} />
      </Field>
      {items.length > 0 && (
        <Disclosure label="Var olan iddialarla ilişkisi">
          <div className="flex flex-col gap-4 pt-3">
            <Field id="iddia-dogrular" label="Doğruladığı iddialar" optional>
              <SearchablePicker id="iddia-dogrular" multiple items={items} value={corroborates} onChange={setCorroborates} placeholder="İddia ara" />
            </Field>
            <Field id="iddia-celisir" label="Çeliştiği iddialar" optional>
              <SearchablePicker id="iddia-celisir" multiple items={items} value={contradicts} onChange={setContradicts} placeholder="İddia ara" />
            </Field>
            <Field id="iddia-yerine" label="Yerini aldığı iddia" optional hint="Eski iddia silinmez, geçerlilik aralığı kapanır.">
              <SearchablePicker id="iddia-yerine" items={items} value={supersedes} onChange={setSupersedes} placeholder="İddia ara" />
            </Field>
          </div>
        </Disclosure>
      )}
    </DialogForm>
  );
}

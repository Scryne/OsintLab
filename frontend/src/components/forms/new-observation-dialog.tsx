"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { api } from "@/lib/api";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";

/** Elle gözlem ekleme. Masa ve Gözlemler sayfasında aynı diyalog açılır. */
export function NewObservation({ onCreated, variant = "default" }: { onCreated: () => void; variant?: "default" | "outline" }) {
  return (
    <FormDialog
      trigger={
        <Button variant={variant}>
          <Plus aria-hidden /> Yeni gözlem
        </Button>
      }
      title="Yeni gözlem"
      description="Bulduğun metni olduğu gibi yapıştır. Kuyruğa girer, iddia olması senin kararındır."
    >
      <NewObservationBody onCreated={onCreated} />
    </FormDialog>
  );
}

function NewObservationBody({ onCreated }: { onCreated: () => void }) {
  const toast = useToast();
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  return (
    <DialogForm
      submitLabel="Gözlemi ekle"
      busyLabel="Ekleniyor…"
      ready={!!text.trim()}
      onSubmit={async () => {
        await api.observations.create({ raw_content: text.trim(), source_url: url.trim() || null });
        toast("Gözlem eklendi, terfi kuyruğunda bekliyor.", "success");
        onCreated();
      }}
    >
      <Field id="gozlem-metin" label="Ham metin">
        <Textarea id="gozlem-metin" value={text} onChange={(e) => setText(e.target.value)} rows={7} />
      </Field>
      <Field id="gozlem-adres" label="Nereden aldın?" optional hint="Adres verirsen kaynağı ve bağımsızlığı kendiliğinden eşleşir.">
        <Input id="gozlem-adres" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
      </Field>
    </DialogForm>
  );
}

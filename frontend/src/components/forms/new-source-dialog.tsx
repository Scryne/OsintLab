"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { fmtScore } from "@/lib/format";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { TypeCombo } from "@/components/forms/type-combo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export const SOURCE_TYPES = ["haber sitesi", "resmi açıklama", "sosyal medya", "blog", "akademik yayın", "kamu kaydı"];

type Props = { onCreated: () => void; existingTypes: string[] };

export function NewSourceDialog(props: Props) {
  return (
    <FormDialog trigger={<Button>Yeni kaynak</Button>} title="Yeni kaynak" description="Bir iddianın kimden geldiği. Güvenilirliği, ona dayanan her iddianın puanına girer.">
      <Body {...props} />
    </FormDialog>
  );
}

function Body({ onCreated, existingTypes }: Props) {
  const toast = useToast();
  const [name, setName] = useState("");
  const [type, setType] = useState(SOURCE_TYPES[0]);
  const [url, setUrl] = useState("");
  const [reliability, setReliability] = useState(0.5);
  return (
    <DialogForm
      submitLabel="Kaynağı ekle"
      busyLabel="Ekleniyor…"
      ready={!!name.trim() && !!type.trim()}
      onSubmit={async () => {
        await api.sources.create({ name: name.trim(), source_type: type.trim(), url: url.trim() || null, reliability });
        toast(`${name.trim()} kaynaklara eklendi.`, "success");
        onCreated();
      }}
    >
      <Field id="kaynak-ad" label="Ad">
        <Input id="kaynak-ad" value={name} onChange={(e) => setName(e.target.value)} placeholder="Örnek: Anadolu Ajansı" />
      </Field>
      <Field id="kaynak-tur" label="Tür">
        <TypeCombo id="kaynak-tur" value={type} onChange={setType} suggestions={[...SOURCE_TYPES, ...existingTypes]} />
      </Field>
      <Field id="kaynak-adres" label="Adres" optional hint="Kuyruktaki gözlemlerin kaynağı bu adresten tanınır.">
        <Input id="kaynak-adres" type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
      </Field>
      <ReliabilityField id="kaynak-guven" value={reliability} onChange={setReliability} />
    </DialogForm>
  );
}

export function ReliabilityField({ id, value, onChange }: { id: string; value: number; onChange: (v: number) => void }) {
  return (
    <Field id={id} label="Güvenilirlik" hint={`Tek başına bu kaynağa dayanan bir iddianın puanına en çok ${fmtScore(value * 0.4)} ekler.`}>
      <div className="flex items-center gap-4">
        <input id={id} type="range" min={0} max={1} step={0.05} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-6 flex-1 accent-foreground" />
        <output htmlFor={id} className="w-10 text-right font-display text-lg font-medium tabular-nums">
          {fmtScore(value)}
        </output>
      </div>
    </Field>
  );
}

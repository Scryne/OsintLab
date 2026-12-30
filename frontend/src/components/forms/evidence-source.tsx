"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { Field } from "@/components/forms/form-dialog";
import { EvidencePicker } from "@/components/forms/pickers";
import { TypeCombo } from "@/components/forms/type-combo";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const EVIDENCE_TYPES = ["fotoğraf", "video", "belge", "uydu görüntüsü", "ekran görüntüsü", "arşiv kaydı", "veri seti"];

/** Kayıtlı bir kanıtı seçme ya da yenisini kaydetme. Kanıt yoksa kullanıcı çıkmaza girmesin diye
 * iki yol aynı yerde. `resolve` seçilen ya da yeni açılan kanıtın kimliğini verir. */
export function useEvidenceSource() {
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [evidenceId, setEvidenceId] = useState<string | null>(null);
  const [type, setType] = useState(EVIDENCE_TYPES[2]);
  const [path, setPath] = useState("");
  return {
    ready: mode === "existing" ? !!evidenceId : !!type.trim(),
    resolve: async () => {
      if (mode === "existing") return evidenceId as string;
      const created = await api.evidence.create({ evidence_type: type.trim(), file_path: path.trim() || null });
      // Bağlama adımı düşerse yeniden denemede ikinci bir kanıt açılmasın.
      setEvidenceId(created.id);
      setMode("existing");
      return created.id;
    },
    fields: (
      <Tabs value={mode} onValueChange={(v) => v && setMode(v as "existing" | "new")}>
        <TabsList aria-label="Kanıtın yeri">
          <TabsTrigger value="existing">Kasadaki kanıt</TabsTrigger>
          <TabsTrigger value="new">Yeni kanıt kaydı</TabsTrigger>
        </TabsList>
        <TabsContent value="existing" className="mt-4">
          <Field id="kanit-sec" label="Kanıt">
            <EvidencePicker id="kanit-sec" value={evidenceId} onChange={setEvidenceId} />
          </Field>
        </TabsContent>
        <TabsContent value="new" className="mt-4 flex flex-col gap-4">
          <Field id="kanit-tur" label="Tür">
            <TypeCombo id="kanit-tur" value={type} onChange={setType} suggestions={EVIDENCE_TYPES} placeholder="Örnek: belge" />
          </Field>
          <Field id="kanit-yol" label="Dosya yolu" optional hint="Dosyanın kendisini saklamak istiyorsan Kanıt Kasası'ndan yükle.">
            <Input id="kanit-yol" value={path} onChange={(e) => setPath(e.target.value)} placeholder="C:\…\rapor.pdf" />
          </Field>
        </TabsContent>
      </Tabs>
    ),
  };
}

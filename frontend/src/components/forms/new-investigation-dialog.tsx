"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

export function NewInvestigationDialog() {
  return (
    <FormDialog trigger={<Button>Yeni soruşturma</Button>} title="Yeni soruşturma" description="Her soruşturma tek bir soruya cevap arar. Kapsam, bulgular ve sonuç o soruya göre değerlendirilir.">
      <Body />
    </FormDialog>
  );
}

function Body() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [question, setQuestion] = useState("");
  return (
    <DialogForm
      submitLabel="Soruşturmayı aç"
      busyLabel="Açılıyor…"
      ready={!!title.trim() && !!question.trim()}
      onSubmit={async () => {
        const created = await api.investigations.create({ title: title.trim(), research_question: question.trim() });
        router.push(`/investigations/${created.id}`);
      }}
    >
      <Field id="sorusturma-soru" label="Araştırma sorusu" hint="Cevaplanabilir tek bir soru yaz.">
        <Textarea id="sorusturma-soru" rows={2} value={question} onChange={(e) => setQuestion(e.target.value)} />
      </Field>
      <Field id="sorusturma-baslik" label="Kısa başlık">
        <Input id="sorusturma-baslik" value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
    </DialogForm>
  );
}

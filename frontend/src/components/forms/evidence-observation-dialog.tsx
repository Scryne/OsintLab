"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { fmtInt } from "@/lib/format";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

type Props = { evidenceId: string; pageCount: number | null; onCreated: () => void };

/** Belgenin tamamı değil seçilen sayfalar: terfi, gözlemin metnini doğrudan iddia metni yapar. */
export function EvidenceObservationDialog(props: Props) {
  return (
    <FormDialog
      trigger={
        <Button size="sm" variant="outline">
          Gözlem üret
        </Button>
      }
      title="Belgeden gözlem üret"
      description="Seçtiğin sayfaların metni gözlem olarak kuyruğa girer. İddiaya çevirmek yine senin kararın."
    >
      <Body {...props} />
    </FormDialog>
  );
}

function Body({ evidenceId, pageCount, onCreated }: Props) {
  const toast = useToast();
  const max = pageCount ?? 1;
  const [from, setFrom] = useState("1");
  const [to, setTo] = useState("1");
  const f = Number(from);
  const t = Number(to);
  const valid = Number.isInteger(f) && Number.isInteger(t) && f >= 1 && t >= f && t <= max;
  return (
    <DialogForm
      submitLabel="Gözlem üret"
      busyLabel="Üretiliyor…"
      ready={valid}
      onSubmit={async () => {
        const obs = await api.evidence.createObservation(evidenceId, { page_from: f, page_to: t });
        const n = obs.injection_hits?.length ?? 0;
        toast(
          n ? `Gözlem kuyruğa eklendi. Dikkat: metinde talimat gibi görünen ${n} ifade var.` : `Gözlem kuyruğa eklendi (${fmtInt(obs.raw_content.length)} karakter).`,
          n ? "default" : "success"
        );
        onCreated();
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <Field id="sayfa-ilk" label="İlk sayfa">
          <Input id="sayfa-ilk" type="number" min={1} max={max} value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field id="sayfa-son" label="Son sayfa">
          <Input id="sayfa-son" type="number" min={1} max={max} value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>
      <p className={valid ? "text-[0.8125rem] text-text-tertiary" : "text-[0.8125rem] text-priority-medium-text"}>
        {valid ? `Belge ${fmtInt(max)} sayfa.` : `1 ile ${fmtInt(max)} arasında, ilk sayfası sonuncudan büyük olmayan bir aralık gir.`}
      </p>
    </DialogForm>
  );
}

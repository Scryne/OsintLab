"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { firstLine } from "@/lib/format";
import type { Observation, ObservationPromoteResult } from "@/lib/types";
import { Consequence, DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { ClaimPicker, EntityPicker, EventPicker, EvidencePicker, SourcePicker } from "@/components/forms/pickers";
import { ConfidenceRuler, SUPPORTED_THRESHOLD } from "@/components/provenance/confidence";
import { ProvenanceBlock } from "@/components/provenance/provenance-label";
import { SingleSourceNote } from "@/components/provenance/single-source-note";
import { Button } from "@/components/ui/button";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import { Disclosure } from "@/components/ui/disclosure";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type Props = { observation: Observation; onPromoted: () => void };

/** Tam terfi formu: kaynak, özne, kanıt ve öteki iddialarla ilişki. Kısa yolu terfi kuyruğunda. */
export function PromoteDialog(props: Props) {
  return (
    <FormDialog
      wide
      trigger={
        <Button size="sm" variant="outline">
          Terfi ettir
        </Button>
      }
      title="Gözlemi iddiaya terfi ettir"
      description={firstLine(props.observation.raw_content, 160)}
    >
      <Body {...props} />
    </FormDialog>
  );
}

function Body({ observation, onPromoted }: Props) {
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [about, setAbout] = useState<"entity" | "event" | "none">("entity");
  const [aboutId, setAboutId] = useState<string | null>(null);
  const [supporting, setSupporting] = useState<string[]>([]);
  const [contradicting, setContradicting] = useState<string[]>([]);
  const [corroborates, setCorroborates] = useState<string[]>([]);
  const [contradicts, setContradicts] = useState<string[]>([]);
  const [supersedes, setSupersedes] = useState<string | null>(null);
  const [result, setResult] = useState<ObservationPromoteResult | null>(null);

  if (result) {
    const { claim } = result;
    return (
      <div role="status" className="flex flex-col gap-4">
        <h3 className="section-title">Gözlem iddiaya dönüştü</h3>
        <ConfidenceRuler claimId={claim.id} state={claim.knowledge_state} confidence={claim.confidence} />
        {claim.confidence < SUPPORTED_THRESHOLD && <SingleSourceNote />}
        {result.why_matters.length > 0 && (
          <ProvenanceBlock type="SYSTEM_INFERENCE">
            <ul className="flex flex-col gap-1.5">
              {result.why_matters.map((r) => (
                <li key={r.text}>{r.text}</li>
              ))}
            </ul>
          </ProvenanceBlock>
        )}
        <DialogFooter>
          <Button variant="outline" nativeButton={false} render={<Link href={`/claims/view?id=${encodeURIComponent(claim.id)}`} />}>
            İddiayı aç
          </Button>
          <DialogClose render={<Button autoFocus />}>Kapat</DialogClose>
        </DialogFooter>
      </div>
    );
  }

  const linked = about !== "none" && !!aboutId;
  return (
    <DialogForm
      submitLabel="İddiaya terfi ettir"
      busyLabel="Terfi ettiriliyor…"
      ready={!!sourceId}
      onSubmit={async () => {
        const res = await api.observations.promote(observation.id, {
          source_id: sourceId as string,
          about_entity_id: about === "entity" ? aboutId : null,
          about_event_id: about === "event" ? aboutId : null,
          evidence_ids: supporting,
          contradicting_evidence_ids: contradicting,
          corroborates,
          contradicts,
          supersedes,
        });
        setResult(res);
        onPromoted();
        return false;
      }}
    >
      <Field id="terfi-kaynak" label="Bunu kim söylüyor?">
        <SourcePicker id="terfi-kaynak" value={sourceId} onChange={setSourceId} />
      </Field>
      <div className="flex flex-col gap-1.5">
        <span className="field-label" id="terfi-ozne">
          Kimin hakkında?
        </span>
        <Tabs
          value={about}
          onValueChange={(v) => {
            if (!v) return;
            setAbout(v as typeof about);
            setAboutId(null);
          }}
        >
          <TabsList aria-labelledby="terfi-ozne">
            <TabsTrigger value="entity">Bir varlık</TabsTrigger>
            <TabsTrigger value="event">Bir olay</TabsTrigger>
            <TabsTrigger value="none">Hiçbiri</TabsTrigger>
          </TabsList>
          <TabsContent value="entity" className="mt-3">
            <EntityPicker id="terfi-varlik" aria-label="Varlık" value={aboutId} onChange={setAboutId} />
          </TabsContent>
          <TabsContent value="event" className="mt-3">
            <EventPicker id="terfi-olay" aria-label="Olay" value={aboutId} onChange={setAboutId} />
          </TabsContent>
        </Tabs>
      </div>
      {!linked && <Consequence>Bağlanmayan iddia hiçbir varlığın ya da olayın sayfasında görünmez. Bağı sonradan da kurabilirsin.</Consequence>}
      <Disclosure label="Kanıt ekle">
        <div className="flex flex-col gap-4">
          <Field id="terfi-destek" label="Destekleyen kanıt" optional>
            <EvidencePicker id="terfi-destek" multiple value={supporting} onChange={setSupporting} />
          </Field>
          <Field id="terfi-celisen" label="Çürüten kanıt" optional>
            <EvidencePicker id="terfi-celisen" multiple value={contradicting} onChange={setContradicting} />
          </Field>
        </div>
      </Disclosure>
      <Disclosure label="Öteki iddialarla ilişkisi">
        <div className="flex flex-col gap-4">
          <Field id="terfi-dogrular" label="Doğruladığı iddialar" optional>
            <ClaimPicker id="terfi-dogrular" multiple value={corroborates} onChange={setCorroborates} />
          </Field>
          <Field id="terfi-celisir" label="Çeliştiği iddialar" optional hint={contradicts.length > 0 ? "İki taraf da “Çelişkili” olur; hiçbiri silinmez." : undefined}>
            <ClaimPicker id="terfi-celisir" multiple value={contradicts} onChange={setContradicts} />
          </Field>
          <Field id="terfi-yerine" label="Yerini aldığı iddia" optional hint={supersedes ? "Eski iddia silinmez, geçerliliği bugün biter." : undefined}>
            <ClaimPicker id="terfi-yerine" value={supersedes} onChange={setSupersedes} />
          </Field>
        </div>
      </Disclosure>
    </DialogForm>
  );
}

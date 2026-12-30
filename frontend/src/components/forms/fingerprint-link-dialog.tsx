"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { fold } from "@/lib/format";
import { entityTypeSuggestions, entityTypeValue } from "@/lib/labels";
import { useApi } from "@/lib/use-api";
import { RawText } from "@/components/desk/page";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { EntityPicker } from "@/components/forms/pickers";
import { TypeCombo } from "@/components/forms/type-combo";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const TYPES = entityTypeSuggestions(["Organization", "Company", "Person"]);

type Props = { evidenceId: string; field: string; value: string; onLinked: () => void };

/** Belgenin üst veri alanını bir varlığa bağlar. Olası eşleşmeyi sistem söyler, bağı insan kurar. */
export function FingerprintLinkDialog(props: Props) {
  return (
    <FormDialog
      trigger={
        <Button size="xs" variant="outline">
          Varlığa bağla
        </Button>
      }
      title="Üst veriyi varlığa bağla"
      description="Bu değer belgenin içinden geliyor; belgeyi üreten ne yazdıysa o. Kime ait olduğuna sen karar verirsin."
    >
      <Body {...props} />
    </FormDialog>
  );
}

function Body({ evidenceId, field, value, onLinked }: Props) {
  const toast = useToast();
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [entityId, setEntityId] = useState<string | null>(null);
  const [type, setType] = useState(TYPES[0]);
  const { data: entities } = useApi(() => api.entities.list(), []);
  const v = fold(value.trim());
  const likely = v.length > 2 ? entities?.find((e) => fold(e.name).includes(v) || v.includes(fold(e.name))) : undefined;
  return (
    <DialogForm
      submitLabel="Bağla"
      busyLabel="Bağlanıyor…"
      ready={mode === "existing" ? !!entityId : !!type.trim()}
      onSubmit={async () => {
        let target = entityId;
        if (mode === "new") {
          target = (await api.entities.create({ entity_type: entityTypeValue(type), name: value.trim() })).id;
          setEntityId(target);
          setMode("existing");
        }
        await api.evidence.linkFingerprint(evidenceId, target as string, field);
        toast("Üst veri alanı varlığa bağlandı.", "success");
        onLinked();
      }}
    >
      <RawText label={`Üst veri alanı: ${field}`}>{value}</RawText>
      <Tabs value={mode} onValueChange={(m) => m && setMode(m as "existing" | "new")}>
        <TabsList aria-label="Hedef varlık">
          <TabsTrigger value="existing">Kayıtlı varlık</TabsTrigger>
          <TabsTrigger value="new">Yeni varlık</TabsTrigger>
        </TabsList>
        <TabsContent value="existing" className="mt-4 flex flex-col gap-2">
          <Field id="ustveri-varlik" label="Varlık">
            <EntityPicker id="ustveri-varlik" value={entityId} onChange={setEntityId} />
          </Field>
          {likely && !entityId && (
            <p className="text-[0.8125rem] text-text-secondary">
              Ada göre olası eşleşme:{" "}
              <button type="button" className="link text-foreground" onClick={() => setEntityId(likely.id)}>
                {likely.name}
              </button>
            </p>
          )}
        </TabsContent>
        <TabsContent value="new" className="mt-4">
          <Field id="ustveri-tur" label="Türü" hint={`“${value.trim()}” adıyla yeni bir varlık açılır.`}>
            <TypeCombo id="ustveri-tur" value={type} onChange={setType} suggestions={TYPES} placeholder="Örnek: Kurum" />
          </Field>
        </TabsContent>
      </Tabs>
    </DialogForm>
  );
}

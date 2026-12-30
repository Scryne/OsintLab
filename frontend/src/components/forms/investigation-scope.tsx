"use client";

import { useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { api } from "@/lib/api";
import { errText } from "@/lib/format";
import { entityTypeLabel } from "@/lib/labels";
import type { InvestigationWorkspace } from "@/lib/types";
import { Section } from "@/components/desk/page";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { EntityPicker, EventPicker } from "@/components/forms/pickers";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";

type Kind = "entity" | "event";

/** Soruşturmanın incelediği varlık ve olaylar. Kaynak, gözlem, iddia ve kanıt listeleri buradan türer;
 * bu yüzden değişince bütün sayfa tazelenir. */
export function InvestigationScope({
  investigationId,
  scope,
  readOnly,
  onChanged,
}: {
  investigationId: string;
  scope: InvestigationWorkspace["scope"];
  readOnly: boolean;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const rows = [
    ...scope.entities.map((e) => ({ kind: "entity" as Kind, id: e.id, name: e.name, type: entityTypeLabel(e.entity_type), href: `/entities/${e.id}` })),
    ...scope.events.map((e) => ({ kind: "event" as Kind, id: e.id, name: e.title, type: `Olay, ${e.event_type}`, href: `/events/${e.id}` })),
  ];
  const add = (kind: Kind, id: string) => (kind === "entity" ? api.investigations.addEntity(investigationId, id) : api.investigations.addEvent(investigationId, id));
  const drop = (kind: Kind, id: string) => (kind === "entity" ? api.investigations.removeEntity(investigationId, id) : api.investigations.removeEvent(investigationId, id));

  async function remove(kind: Kind, id: string, name: string) {
    setBusy(id);
    try {
      await drop(kind, id);
      toast(`${name} kapsamdan çıkarıldı.`, "success", {
        action: {
          label: "Geri al",
          onClick: () => {
            add(kind, id)
              .then(onChanged)
              .catch((err) => toast(errText(err, "Geri alınamadı."), "error"));
          },
        },
      });
      onChanged();
    } catch (err) {
      toast(errText(err, "Kapsamdan çıkarılamadı."), "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Section
      id="kapsam"
      title="Kapsam"
      count={rows.length}
      aside={
        !readOnly && (
          <>
            <AddDialog kind="entity" exclude={scope.entities.map((e) => e.id)} add={add} onAdded={onChanged} />
            <AddDialog kind="event" exclude={scope.events.map((e) => e.id)} add={add} onAdded={onChanged} />
          </>
        )
      }
    >
      {rows.length === 0 && <EmptyState title="Kapsam boş" description="İncelenen varlık ve olayları ekle; iddialar, kaynaklar ve kanıtlar onlardan gelir." />}
      <ul className="-mt-3 divide-y divide-line">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
            <span className="min-w-0">
              <Link href={r.href} className="font-medium break-words hover:underline hover:decoration-line-strong hover:underline-offset-3">
                {r.name}
              </Link>
              <span className="block text-[0.8125rem] text-text-tertiary">{r.type}</span>
            </span>
            {!readOnly && (
              <Button size="icon-xs" variant="ghost" aria-label={`${r.name} kaydını kapsamdan çıkar`} disabled={busy === r.id} onClick={() => remove(r.kind, r.id, r.name)}>
                <X aria-hidden />
              </Button>
            )}
          </li>
        ))}
      </ul>
    </Section>
  );
}

type AddProps = { kind: Kind; exclude: string[]; add: (kind: Kind, id: string) => Promise<unknown>; onAdded: () => void };

function AddDialog(props: AddProps) {
  const entity = props.kind === "entity";
  return (
    <FormDialog
      trigger={
        <Button size="xs" variant="outline">
          {entity ? "Varlık ekle" : "Olay ekle"}
        </Button>
      }
      title={entity ? "Kapsama varlık ekle" : "Kapsama olay ekle"}
      description="Eklediğin kaydın iddiaları, kaynakları ve kanıtları bu soruşturmada görünür."
    >
      <AddBody {...props} />
    </FormDialog>
  );
}

function AddBody({ kind, exclude, add, onAdded }: AddProps) {
  const toast = useToast();
  const [id, setId] = useState<string | null>(null);
  const Picker = kind === "entity" ? EntityPicker : EventPicker;
  return (
    <DialogForm
      submitLabel="Kapsama ekle"
      busyLabel="Ekleniyor…"
      ready={!!id}
      onSubmit={async () => {
        await add(kind, id as string);
        toast("Kapsama eklendi.", "success");
        onAdded();
      }}
    >
      <Field id="kapsam-kayit" label={kind === "entity" ? "Varlık" : "Olay"}>
        <Picker id="kapsam-kayit" value={id} onChange={setId} exclude={exclude} />
      </Field>
    </DialogForm>
  );
}

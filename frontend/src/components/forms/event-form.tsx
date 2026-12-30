"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { toLocalInput } from "@/lib/format";
import type { EventItem } from "@/lib/types";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { TypeCombo } from "@/components/forms/type-combo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

export const EVENT_TYPES = ["lansman", "kesinti", "güvenlik olayı", "açıklama", "dava", "satın alma", "saldırı", "yaptırım"];

/** Olay günü yerel takvim günüdür; saat verilmediği için gün ortası değil başlangıcı kaydedilir. */
export const dayToIso = (day: string) => (day ? new Date(`${day}T00:00`).toISOString() : null);

export function NewEventDialog({ existingTypes }: { existingTypes: string[] }) {
  return (
    <FormDialog trigger={<Button>Yeni olay</Button>} title="Yeni olay" description="Bir lansman, kesinti, dava ya da saldırı. Güvenini sen girmezsin, bağladığın iddialardan gelir.">
      <Body existingTypes={existingTypes} />
    </FormDialog>
  );
}

export function EditEventDialog({ event, onSaved }: { event: EventItem; onSaved: () => void }) {
  return (
    <FormDialog
      trigger={
        <Button size="sm" variant="outline">
          Düzenle
        </Button>
      }
      title="Olayı düzenle"
      description="Bağlı iddiaların metnine dokunulmaz."
    >
      <Body event={event} existingTypes={[event.event_type]} onSaved={onSaved} />
    </FormDialog>
  );
}

function Body({ event, existingTypes, onSaved }: { event?: EventItem; existingTypes: string[]; onSaved?: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const initialDay = toLocalInput(event?.occurred_at).slice(0, 10);
  const [title, setTitle] = useState(event?.title ?? "");
  const [type, setType] = useState(event?.event_type ?? "");
  const [day, setDay] = useState(initialDay);
  const [location, setLocation] = useState(event?.location ?? "");
  return (
    <DialogForm
      submitLabel={event ? "Değişiklikleri kaydet" : "Olayı ekle"}
      ready={!!title.trim() && !!type.trim()}
      onSubmit={async () => {
        const common = { title: title.trim(), event_type: type.trim(), location: location.trim() || null };
        if (!event) {
          const created = await api.events.create({ ...common, occurred_at: dayToIso(day) });
          router.push(`/events/${created.id}`);
          return;
        }
        // Gün değişmediyse gönderilmez: kayıtlı saat, yalnız başlık düzeltilirken silinmesin.
        await api.events.update(event.id, day === initialDay ? common : { ...common, occurred_at: dayToIso(day) });
        toast("Olay güncellendi.", "success");
        onSaved?.();
      }}
    >
      <Field id="olay-baslik" label="Ne oldu?">
        <Input id="olay-baslik" value={title} onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="olay-tur" label="Tür">
          <TypeCombo id="olay-tur" value={type} onChange={setType} suggestions={[...EVENT_TYPES, ...existingTypes]} placeholder="Örnek: kesinti" />
        </Field>
        <Field id="olay-gun" label="Ne zaman?" optional>
          <Input id="olay-gun" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
        </Field>
      </div>
      <Field id="olay-yer" label="Nerede?" optional>
        <Input id="olay-yer" value={location} onChange={(e) => setLocation(e.target.value)} />
      </Field>
    </DialogForm>
  );
}

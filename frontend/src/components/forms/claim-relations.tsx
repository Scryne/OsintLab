"use client";

import { useCallback, useState } from "react";
import { api } from "@/lib/api";
import type { Claim } from "@/lib/types";
import { Consequence, DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { ClaimPicker } from "@/components/forms/pickers";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

/** Var olan bir iddiayı bir varlığa ya da olaya bağlar. Hiçbir şeye bağlı olmayanlar başta. */
export function ClaimLinkDialog({ entityId, eventId, onLinked }: { entityId?: string; eventId?: string; onLinked: () => void }) {
  return (
    <FormDialog
      wide
      trigger={
        <Button size="sm" variant="outline">
          Var olan iddiayı bağla
        </Button>
      }
      title={eventId ? "İddiayı bu olaya bağla" : "İddiayı bu varlığa bağla"}
      description="İddianın metni değişmez, yalnızca ne hakkında olduğu düzelir."
    >
      <LinkBody entityId={entityId} eventId={eventId} onLinked={onLinked} />
    </FormDialog>
  );
}

function LinkBody({ entityId, eventId, onLinked }: { entityId?: string; eventId?: string; onLinked: () => void }) {
  const toast = useToast();
  const [claimId, setClaimId] = useState<string | null>(null);
  const rank = useCallback(
    (c: Claim) => {
      if (entityId ? c.about_entity_id === entityId : c.about_event_id === eventId) return null;
      if (!c.about_entity_id && !c.about_event_id) return { order: 0, note: "bağlantısız" };
      return { order: 1, note: c.about_event_id ? "bir olay hakkında" : "bir varlık hakkında" };
    },
    [entityId, eventId]
  );
  return (
    <DialogForm
      submitLabel="Bağla"
      busyLabel="Bağlanıyor…"
      ready={!!claimId}
      onSubmit={async () => {
        if (eventId) await api.events.linkClaim(eventId, claimId as string);
        else await api.claims.updateAbout(claimId as string, { about_entity_id: entityId });
        toast("İddia bağlandı.", "success");
        onLinked();
      }}
    >
      <Field id="bagla-iddia" label="İddia">
        <ClaimPicker id="bagla-iddia" value={claimId} onChange={setClaimId} rank={rank} />
      </Field>
      <Consequence>
        Bir iddia ya bir varlık ya bir olay hakkındadır. Başka bir kayda bağlıysa o bağın yerini bu alır.
      </Consequence>
    </DialogForm>
  );
}

type PairProps = { entityClaimIds: string[]; onLinked: () => void };

/** İki iddia arasındaki bağlar için: bu sayfanın iddiaları başta, seçilen öteki alanda gizli. */
function usePair(ids: string[]) {
  const [a, setA] = useState<string | null>(null);
  const [b, setB] = useState<string | null>(null);
  const key = ids.join();
  const order = useCallback(
    (hidden: string | null) => (c: Claim) =>
      c.id === hidden ? null : key.split(",").includes(c.id) ? { order: 0, note: "bu sayfadan" } : { order: 1 },
    [key]
  );
  const rankA = useCallback((c: Claim) => order(b)(c), [order, b]);
  const rankB = useCallback((c: Claim) => order(a)(c), [order, a]);
  return { a, setA, b, setB, rankA, rankB };
}

export function ClaimContradictDialog(props: PairProps) {
  return (
    <FormDialog
      wide
      trigger={
        <Button size="sm" variant="outline">
          Çelişki kur
        </Button>
      }
      title="İki iddia çelişiyor"
      description="Sistem çelişkiyi kendisi saptamaz, bu senin kararın."
    >
      <ContradictBody {...props} />
    </FormDialog>
  );
}

function ContradictBody({ entityClaimIds, onLinked }: PairProps) {
  const toast = useToast();
  const p = usePair(entityClaimIds);
  return (
    <DialogForm
      submitLabel="Çelişkiyi kaydet"
      ready={!!p.a && !!p.b}
      onSubmit={async () => {
        await api.claims.addContradiction(p.a as string, p.b as string);
        toast("Çelişki kaydedildi, iki iddia da çelişkili sayılıyor.", "success");
        onLinked();
      }}
    >
      <Field id="celiski-a" label="İddia">
        <ClaimPicker id="celiski-a" value={p.a} onChange={p.setA} rank={p.rankA} />
      </Field>
      <Field id="celiski-b" label="Çeliştiği iddia">
        <ClaimPicker id="celiski-b" value={p.b} onChange={p.setB} rank={p.rankB} />
      </Field>
      <Consequence>İki iddia da Çelişkili durumuna geçer ve puanları düşer. Hiçbiri silinmez, metinleri değişmez.</Consequence>
    </DialogForm>
  );
}

export function ClaimSupersedeDialog(props: PairProps) {
  return (
    <FormDialog
      wide
      trigger={
        <Button size="sm" variant="outline">
          Yerine geçme
        </Button>
      }
      title="Bir iddia ötekinin yerini aldı"
      description="Bilgi güncellendiğinde kullan: eskisi yanlış değildi, artık geçerli değil."
    >
      <SupersedeBody {...props} />
    </FormDialog>
  );
}

function SupersedeBody({ entityClaimIds, onLinked }: PairProps) {
  const toast = useToast();
  const p = usePair(entityClaimIds);
  return (
    <DialogForm
      submitLabel="Yerine geçmeyi kaydet"
      ready={!!p.a && !!p.b}
      onSubmit={async () => {
        await api.claims.addSupersede(p.a as string, p.b as string);
        toast("Kaydedildi, eski iddia arşiv kaydı oldu.", "success");
        onLinked();
      }}
    >
      <Field id="yerine-yeni" label="Yeni iddia">
        <ClaimPicker id="yerine-yeni" value={p.a} onChange={p.setA} rank={p.rankA} />
      </Field>
      <Field id="yerine-eski" label="Yerini bırakan eski iddia">
        <ClaimPicker id="yerine-eski" value={p.b} onChange={p.setB} rank={p.rankB} />
      </Field>
      <Consequence>Eski iddia silinmez. Geçerliliği, yeni iddianın geçerli olmaya başladığı tarihte kapanır.</Consequence>
    </DialogForm>
  );
}

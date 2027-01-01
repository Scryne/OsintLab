"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { fmtDate, fmtDateTime, fmtInt } from "@/lib/format";
import { entityTypeLabel, statusLabel } from "@/lib/labels";
import { useApi } from "@/lib/use-api";
import { Columns, FactList, Page, PageHeader, Section } from "@/components/desk/page";
import { NewClaimDialog } from "@/components/forms/claim-form";
import { ClaimLinkDialog } from "@/components/forms/claim-relations";
import { EditEventDialog } from "@/components/forms/event-form";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { EntityPicker, SourcePicker } from "@/components/forms/pickers";
import { TypeCombo } from "@/components/forms/type-combo";
import { ClaimRecord } from "@/components/provenance/claim-record";
import { ConfidenceRuler } from "@/components/provenance/confidence";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { SkeletonDetail } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";

const ROLES = ["ilgili", "katılımcı", "fail", "mağdur", "tanık", "düzenleyici"];

export function EventDetail({ eventId }: { eventId: string }) {
  const toast = useToast();
  const ev = useApi(() => api.events.get(eventId), [eventId]);
  const rc = useApi(() => api.events.recall(eventId), [eventId]);
  const reload = () => {
    ev.reload();
    rc.reload();
  };

  const error = (!ev.data && ev.error) || (!rc.data && rc.error);
  if (error) return <Page><ErrorState error={error} onRetry={reload} /></Page>;
  if (!ev.data || !rc.data) return <SkeletonDetail />;
  const event = ev.data;
  const recall = rc.data;
  const claims = [...recall.related_claims].sort((a, b) => b.confidence - a.confidence);

  return (
    <Page>
      <PageHeader
        back={{ href: "/events", label: "Olaylar" }}
        record={event.title}
        title={event.title}
        lead={[event.event_type, event.occurred_at ? fmtDate(event.occurred_at) : `${fmtDate(event.created_at)} tarihinde kaydedildi, olduğu gün girilmedi`, event.location].filter(Boolean).join(", ")}
        actions={<EditEventDialog event={event} onSaved={reload} />}
      />
      <Columns
        main={
          <>
            <section aria-label="Olayın güveni" className="panel p-4 sm:p-5">
              <ConfidenceRuler claimId={claims.find((c) => Math.abs(c.confidence - event.confidence) < 0.001)?.id} state={event.knowledge_state} confidence={event.confidence} />
              <p className="mt-2 text-sm text-text-tertiary">
                {claims.length ? `Olayın güveni, bağlı ${fmtInt(claims.length)} iddianın en iyi destekleneninden gelir.` : "Henüz iddia bağlı değil; olayın güveni iddialarından gelir."}
              </p>
            </section>
            <Section
              title="İddialar"
              count={claims.length}
              aside={
                <>
                  <ClaimLinkDialog eventId={eventId} onLinked={reload} />
                  <NewClaimDialog aboutEventId={eventId} relatedClaims={claims} onCreated={reload} />
                </>
              }
            >
              {claims.length === 0 && <EmptyState title="Bu olay hakkında iddia yok" description="Var olan bir iddiayı bağla ya da yenisini ekle." />}
              <ul className="-mt-3 divide-y divide-line">
                {claims.map((c) => (
                  <ClaimRecord
                    key={c.id}
                    claim={c}
                    onChanged={reload}
                    action={
                      <ConfirmButton
                        confirmLabel="İddia silinmez ama hiçbir kayda bağlı kalmaz; sonra bir varlığa bağlayabilirsin."
                        confirmAction="Olaydan çıkar"
                        onConfirm={async () => {
                          await api.events.unlinkClaim(eventId, c.id);
                          toast("İddia olaydan çıkarıldı.", "success");
                          reload();
                        }}
                      >
                        Çıkar
                      </ConfirmButton>
                    }
                  />
                ))}
              </ul>
            </Section>
          </>
        }
        side={
          <>
            <Section title="Karışan varlıklar" count={recall.related_entities.length} aside={<LinkEntity eventId={eventId} linked={recall.related_entities.map((e) => e.id)} onLinked={reload} />}>
              {recall.related_entities.length === 0 && <EmptyState title="Varlık bağlı değil" description="Olaya karışan kişi ve kurumları bağla." />}
              <ul className="-mt-2 divide-y divide-line">
                {recall.related_entities.map((e) => (
                  <li key={e.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2.5">
                    <span className="min-w-0">
                      <Link href={`/entities/${e.id}`} className="font-medium wrap-anywhere hover:underline hover:decoration-line-strong hover:underline-offset-3">
                        {e.name}
                      </Link>
                      <span className="block text-sm text-text-tertiary">{entityTypeLabel(e.entity_type)}</span>
                    </span>
                    <ConfirmButton
                      size="xs"
                      variant="ghost"
                      aria-label={`${e.name} varlığını olaydan çıkar`}
                      confirmLabel="Varlık silinmez."
                      confirmAction="Olaydan çıkar"
                      onConfirm={async () => {
                        await api.events.unlinkEntity(eventId, e.id);
                        toast(`${e.name} olaydan çıkarıldı.`, "success");
                        reload();
                      }}
                    >
                      Çıkar
                    </ConfirmButton>
                  </li>
                ))}
              </ul>
            </Section>
            <Section title="Bildiren kaynaklar" count={recall.reported_by.length} aside={<LinkSource eventId={eventId} linked={recall.reported_by.map((s) => s.id)} onLinked={reload} />}>
              {recall.reported_by.length === 0 && <EmptyState title="Kaynak bağlı değil" description="Olayı kimin bildirdiğini bağla." />}
              <ul className="-mt-2 divide-y divide-line">
                {recall.reported_by.map((s) => (
                  <li key={s.id} className="py-2.5">
                    <Link href={`/sources/${s.id}`} className="font-medium hover:underline hover:decoration-line-strong hover:underline-offset-3">
                      {s.name}
                    </Link>
                    <span className="block text-sm text-text-tertiary">{s.source_type}</span>
                  </li>
                ))}
              </ul>
            </Section>
            <Section title="Soruşturmalar" count={recall.related_investigations.length}>
              {recall.related_investigations.length === 0 && <p className="text-text-tertiary">Hiçbir soruşturmanın kapsamında değil.</p>}
              <ul className="-mt-2 divide-y divide-line">
                {recall.related_investigations.map((i) => (
                  <li key={i.id} className="py-2.5">
                    <Link href={`/investigations/${i.id}`} className="font-medium hover:underline hover:decoration-line-strong hover:underline-offset-3">
                      {i.title}
                    </Link>
                    <span className="block text-sm text-text-tertiary">{statusLabel("investigation", i.status)}</span>
                  </li>
                ))}
              </ul>
            </Section>
            <Section title="Kayıt">
              <FactList items={[{ label: "Olduğu gün", value: event.occurred_at ? fmtDateTime(event.occurred_at) : "girilmedi" }, { label: "Kaydedildi", value: fmtDateTime(event.created_at) }]} />
            </Section>
          </>
        }
      />
    </Page>
  );
}

type LinkProps = { eventId: string; linked: string[]; onLinked: () => void };
const small = (label: string) => (
  <Button size="xs" variant="outline">
    {label}
  </Button>
);

function LinkEntity(props: LinkProps) {
  return (
    <FormDialog trigger={small("Varlık bağla")} title="Olaya karışan varlık" description="Rolünü sen yazarsın; sistem faili mağdurdan ayırt edemez.">
      <LinkEntityBody {...props} />
    </FormDialog>
  );
}

function LinkEntityBody({ eventId, linked, onLinked }: LinkProps) {
  const toast = useToast();
  const [entityId, setEntityId] = useState<string | null>(null);
  const [role, setRole] = useState("ilgili");
  return (
    <DialogForm
      submitLabel="Varlığı bağla"
      busyLabel="Bağlanıyor…"
      ready={!!entityId && !!role.trim()}
      onSubmit={async () => {
        await api.events.linkEntity(eventId, entityId as string, role.trim());
        toast("Varlık olaya bağlandı.", "success");
        onLinked();
      }}
    >
      <Field id="olay-varlik" label="Varlık">
        <EntityPicker id="olay-varlik" value={entityId} onChange={setEntityId} exclude={linked} />
      </Field>
      <Field id="olay-rol" label="Olaydaki rolü">
        <TypeCombo id="olay-rol" value={role} onChange={setRole} suggestions={ROLES} />
      </Field>
    </DialogForm>
  );
}

function LinkSource(props: LinkProps) {
  return (
    <FormDialog trigger={small("Kaynak bağla")} title="Olayı bildiren kaynak" description="Bu olayı haber yapan ya da duyuran kaynağı bağlar.">
      <LinkSourceBody {...props} />
    </FormDialog>
  );
}

function LinkSourceBody({ eventId, linked, onLinked }: LinkProps) {
  const toast = useToast();
  const [sourceId, setSourceId] = useState<string | null>(null);
  return (
    <DialogForm
      submitLabel="Kaynağı bağla"
      busyLabel="Bağlanıyor…"
      ready={!!sourceId}
      onSubmit={async () => {
        await api.events.linkSource(eventId, sourceId as string);
        toast("Kaynak bağlandı.", "success");
        onLinked();
      }}
    >
      <Field id="olay-kaynak" label="Kaynak">
        <SourcePicker id="olay-kaynak" value={sourceId} onChange={setSourceId} exclude={linked} />
      </Field>
    </DialogForm>
  );
}

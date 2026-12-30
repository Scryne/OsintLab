"use client";

import { useMemo, useRef, useState } from "react";
import { api } from "@/lib/api";
import { firstLine, fmtInt } from "@/lib/format";
import type { ObservationPromoteBatchResult, QueueItem } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { EntityPicker, SourcePicker } from "@/components/forms/pickers";
import { SingleSourceNote } from "@/components/provenance/single-source-note";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Choices } from "@/components/ui/choice";
import { DialogClose, DialogFooter } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";

type Mode = "suggested" | "uniform";

/** Seçili gözlemleri tek kararla iddiaya çevirir. Kümeyi analist seçer, ne olacağını önce görür. */
export function BulkPromoteDialog({ items, onDone }: { items: QueueItem[]; onDone: () => void }) {
  // Kuyruk ancak diyalog kapanınca yenilenir: seçim boşalınca bu düğme sayfadan kalkar ve
  // sonuç ekranı okunmadan kapanırdı.
  const done = useRef(false);
  return (
    <FormDialog
      wide
      onClosed={() => {
        if (done.current) onDone();
        done.current = false;
      }}
      trigger={
        <Button size="sm" disabled={!items.length}>
          İddiaya terfi ettir
        </Button>
      }
      title={`${fmtInt(items.length)} gözlemi iddiaya terfi ettir`}
      description="Her gözlemden bir iddia çıkar. Kaynağı ve varlığı kayıtların önerisinden al ya da hepsine aynısını ver."
    >
      <Body items={items} onDone={() => (done.current = true)} />
    </FormDialog>
  );
}

function Body({ items, onDone }: { items: QueueItem[]; onDone: () => void }) {
  const toast = useToast();
  const [mode, setMode] = useState<Mode>("suggested");
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [entityId, setEntityId] = useState<string | null>(null);
  const [requireEntity, setRequireEntity] = useState(true);
  const [result, setResult] = useState<ObservationPromoteBatchResult | null>(null);
  const { data: sources } = useApi(() => api.sources.list(), []);
  const { data: entities } = useApi(() => api.entities.list(), []);

  /** Kuyruk yanıtının taşıdığı önerilerin gruplanmış hali; kararı backend verir. */
  const plan = useMemo(() => {
    const groups = new Map<string, { source: string; entity: string | null; count: number }>();
    const blocked: { id: string; headline: string; reason: string }[] = [];
    if (mode === "uniform" && !sourceId) return { groups: [], blocked };
    for (const item of items) {
      const source = mode === "uniform" ? sources?.find((s) => s.id === sourceId)?.name : item.suggested_source_name;
      const entity = (mode === "uniform" ? entities?.find((e) => e.id === entityId)?.name : item.matched_entities[0]?.name) ?? null;
      const headline = firstLine(item.raw_content, 80);
      if (!source) {
        blocked.push({ id: item.id, headline, reason: item.host ? `${item.host} için kayıtlı kaynak yok` : "Kaynak adresi yok" });
      } else if (requireEntity && !entity) {
        blocked.push({ id: item.id, headline, reason: "Tanınan bir varlık geçmiyor" });
      } else {
        const key = JSON.stringify([source, entity]);
        const g = groups.get(key) ?? { source, entity, count: 0 };
        g.count += 1;
        groups.set(key, g);
      }
    }
    return { groups: [...groups.values()].sort((a, b) => b.count - a.count), blocked };
  }, [items, mode, sourceId, entityId, requireEntity, sources, entities]);
  const count = plan.groups.reduce((n, g) => n + g.count, 0);

  if (result) return <Result result={result} />;
  return (
    <DialogForm
      submitLabel={count ? `${fmtInt(count)} gözlemi terfi ettir` : "Terfi ettir"}
      busyLabel="Terfi ettiriliyor…"
      ready={count > 0}
      onSubmit={async () => {
        const uniform = mode === "uniform";
        const res = await api.observations.promoteBatch({
          observationIds: items.map((i) => i.id),
          sourceId: uniform ? sourceId : null,
          entityId: uniform ? entityId : null,
          requireEntity,
        });
        const made = res.promoted + res.below_threshold;
        toast(`${fmtInt(made)} iddia oluştu${res.skipped ? `, ${fmtInt(res.skipped)} gözlem kuyrukta kaldı` : ""}.`, made ? "success" : "default");
        setResult(res);
        onDone();
        return false;
      }}
    >
      <Choices
        label="Kaynak ve varlık nereden gelsin"
        value={mode}
        onChange={setMode}
        options={[
          { value: "suggested", label: "Her kaydın kendi önerisi" },
          { value: "uniform", label: "Hepsine aynısı" },
        ]}
      />
      {mode === "uniform" && (
        <>
          <Field id="bulk-source" label="Kaynak">
            <SourcePicker id="bulk-source" value={sourceId} onChange={setSourceId} />
          </Field>
          <Field id="bulk-entity" label="Varlık" optional={!requireEntity}>
            <EntityPicker id="bulk-entity" value={entityId} onChange={setEntityId} />
          </Field>
        </>
      )}
      <label className="flex cursor-pointer items-start gap-3">
        <Checkbox className="mt-0.5" checked={requireEntity} onCheckedChange={setRequireEntity} aria-label="Varlığı olmayan gözlemi atla" />
        <span>
          Varlığı olmayan gözlemi atla
          <span className="block text-[0.8125rem] leading-relaxed text-text-tertiary">Varlıksız iddia hiçbir varlık sayfasında görünmez ve benzer iddialarla karşılaştırılamaz.</span>
        </span>
      </label>
      <div className="border-t border-line pt-4">
        <h3 className="field-label">Ne olacak</h3>
        {mode === "uniform" && !sourceId && <p className="mt-1.5 text-text-secondary">Önce kaynağı seç.</p>}
        {(mode === "suggested" || sourceId) && !count && <p className="mt-1.5 text-text-secondary">Bu ayarlarla terfi edecek gözlem yok.</p>}
        <ul className="mt-1.5 max-h-44 overflow-y-auto">
          {plan.groups.map((g) => (
            <li key={`${g.source}-${g.entity}`} className="flex gap-3 py-0.5">
              <span className="w-8 shrink-0 text-right font-display font-medium tabular-nums">{fmtInt(g.count)}</span>
              <span className="min-w-0 text-text-secondary">
                <span className="text-foreground">{g.source}</span> kaynağıyla, {g.entity ? `${g.entity} varlığına` : "varlıksız"}
              </span>
            </li>
          ))}
        </ul>
        {plan.blocked.length > 0 && (
          <details className="mt-3">
            <summary className="cursor-pointer text-priority-medium-text">{fmtInt(plan.blocked.length)} gözlem atlanacak ve kuyrukta kalacak</summary>
            <ul className="mt-1.5 max-h-40 divide-y divide-line overflow-y-auto">
              {plan.blocked.map((b) => (
                <li key={b.id} className="py-1.5 text-[0.8125rem]">
                  <span className="text-text-secondary">{b.headline}</span>
                  <span className="block text-text-tertiary">{b.reason}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </DialogForm>
  );
}

function Result({ result }: { result: ObservationPromoteBatchResult }) {
  const skipped = result.items.filter((i) => i.status === "SKIPPED");
  const rows = [
    { label: "Destekleniyor", value: result.promoted },
    { label: "Bildirildi", value: result.below_threshold },
    { label: "Kuyrukta kaldı", value: result.skipped },
  ];
  return (
    <div className="grid gap-5">
      <dl className="grid grid-cols-3 gap-4 border-y border-line py-4">
        {rows.map((r) => (
          <div key={r.label}>
            <dt className="field-label">{r.label}</dt>
            <dd className="mt-1 font-display text-2xl font-medium tabular-nums">{fmtInt(r.value)}</dd>
          </div>
        ))}
      </dl>
      {result.below_threshold > 0 && <SingleSourceNote />}
      {skipped.length > 0 && (
        <ul className="max-h-56 divide-y divide-line overflow-y-auto">
          {skipped.map((i) => (
            <li key={i.observation_id} className="py-2 text-[0.8125rem]">
              {i.headline}
              <span className="block text-text-tertiary">{i.message}</span>
            </li>
          ))}
        </ul>
      )}
      <DialogFooter>
        <DialogClose render={<Button />}>Kapat</DialogClose>
      </DialogFooter>
    </div>
  );
}

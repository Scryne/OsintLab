"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { errText, fmtInt, matches } from "@/lib/format";
import { entityTypeLabel } from "@/lib/labels";
import { useApi } from "@/lib/use-api";
import type { RelationPairCandidate } from "@/lib/types";
import { PageHeader } from "@/components/desk/page";
import { DetailPane, ListRow, SelectionBar, Workbench, useListKeys, useSelection } from "@/components/desk/workbench";
import { TypeCombo } from "@/components/forms/type-combo";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Label } from "@/components/ui/label";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";

const TYPES = ["ilişkili", "geliştirdi", "sahibi", "ortağı", "rakibi", "parçası", "hedef aldı", "dava açtı", "yatırım yaptı", "satın aldı", "çalışıyor", "bulunduğu yer"];

const pairKey = (c: RelationPairCandidate) => `${c.a.entity_id}::${c.b.entity_id}`;

/** İlişki adayları: aynı iddiada ya da olayda geçen varlık çiftleri. Sistem yalnızca birlikte
 * geçtiklerini söyler; ilişkinin türünü ve yönünü kullanıcı yazar. */
/** "ÖZNE/DEĞME" → hangi varlığın iddianın öznesi olduğu, düz cümleyle. */
function roleText(kinds: string, a: string, b: string): string {
  const [left, right] = kinds.split("/");
  if (left === "ÖZNE" && right === "ÖZNE") return "ikisi de iddianın öznesi";
  if (left === "ÖZNE") return `iddia ${a} hakkında, ${b} metinde geçiyor`;
  if (right === "ÖZNE") return `iddia ${b} hakkında, ${a} metinde geçiyor`;
  return "ikisi de metinde geçiyor";
}

export default function RelationCandidatesPage() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi(() => api.entities.relationPairCandidates(), []);
  const [query, setQuery] = useState("");
  const [currentKey, setCurrentKey] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const [bulkType, setBulkType] = useState("ilişkili");
  const [busy, setBusy] = useState(false);

  const rows = useMemo(() => (data ?? []).filter((c) => matches(query, c.a.name, c.b.name)), [data, query]);
  const selection = useSelection(rows.map(pairKey));
  const found = rows.findIndex((c) => pairKey(c) === currentKey);
  const index = found >= 0 ? found : 0;
  const current = rows[index] ?? null;

  async function decide(list: RelationPairCandidate[], action: "CREATE" | "REJECT", type = "", reversed = false) {
    if (!list.length || busy || (action === "CREATE" && !type.trim())) return;
    setBusy(true);
    try {
      const res = await api.entities.decideRelations(
        list.map((c) => ({
          from_entity_id: reversed ? c.b.entity_id : c.a.entity_id,
          to_entity_id: reversed ? c.a.entity_id : c.b.entity_id,
          action,
          relation_type: type.trim(),
        }))
      );
      const gone = new Set(list.map(pairKey));
      const next = rows.slice(index + 1).find((c) => !gone.has(pairKey(c)));
      setCurrentKey(next ? pairKey(next) : null);
      selection.clear();
      toast(
        action === "CREATE"
          ? `${fmtInt(res.created)} ilişki kuruldu.${res.skipped ? ` ${res.skipped} çift zaten bu türle bağlıydı.` : ""}`
          : `${fmtInt(res.rejected)} çift ilgisiz sayıldı, bir daha önerilmez.`,
        "success",
        action === "REJECT"
          ? {
              action: {
                label: "Geri al",
                onClick: async () => {
                  try {
                    await api.entities.decideRelations(list.map((c) => ({ from_entity_id: c.a.entity_id, to_entity_id: c.b.entity_id, action: "RESET" as const })));
                    setCurrentKey(pairKey(list[0]));
                    reload();
                  } catch (err) {
                    toast(errText(err, "Karar geri alınamadı."), "error");
                  }
                },
              },
            }
          : undefined
      );
      reload();
    } catch (err) {
      toast(errText(err, "Karar kaydedilemedi."), "error");
    } finally {
      setBusy(false);
    }
  }

  const chosen = () => rows.filter((c) => selection.has(pairKey(c)));
  useListKeys({
    count: rows.length,
    index,
    setIndex: (i) => setCurrentKey(pairKey(rows[i])),
    keys: {
      x: () => current && selection.toggle(pairKey(current)),
      i: () => decide(selection.some ? chosen() : current ? [current] : [], "REJECT"),
      b: () => {
        setOpened(true);
        setTimeout(() => document.getElementById("iliski-turu")?.focus(), 30);
      },
    },
  });

  return (
    <Workbench
      listLabel="İlişki adayı çiftler"
      detailTitle={current ? `${current.a.name} ve ${current.b.name}` : "Çift"}
      open={opened && !!current}
      onClose={() => setOpened(false)}
      header={
        <PageHeader
          title={!data ? "İlişki Adayları" : data.length ? `${fmtInt(data.length)} varlık çifti birlikte geçiyor` : "Bekleyen ilişki adayı yok"}
          lead="Aynı iddiada ya da olayda geçen çiftler. Aralarındaki ilişkinin ne olduğunu sen yazarsın; ilgisiz çift bir daha önerilmez."
          actions={
            <Button variant="outline" nativeButton={false} render={<Link href="/graph" />}>
              Grafta gör
            </Button>
          }
        />
      }
      toolbar={
        <>
          <SelectionBar>
            <Checkbox checked={selection.all} indeterminate={selection.some && !selection.all} onCheckedChange={selection.setAll} aria-label="Görünen bütün çiftleri seç" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Varlık ara" aria-label="Çiftlerde ara" className="h-7 min-w-32 flex-1" />
            {selection.some && (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => decide(chosen(), "REJECT")}>
                İlgisiz <Kbd>I</Kbd>
              </Button>
            )}
          </SelectionBar>
          {selection.some && (
            <form
              className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-2 md:pl-8"
              onSubmit={(e) => {
                e.preventDefault();
                decide(chosen(), "CREATE", bulkType);
              }}
            >
              <Label htmlFor="toplu-tur">{selection.selected.length} çifti şu türle bağla</Label>
              <div className="min-w-32 flex-1">
                <TypeCombo id="toplu-tur" value={bulkType} onChange={setBulkType} suggestions={TYPES} placeholder="Örnek: geliştirdi" />
              </div>
              <Button size="sm" type="submit" disabled={busy || !bulkType.trim()}>
                Bağla
              </Button>
            </form>
          )}
        </>
      }
      list={
        <>
          {loading && !data && <SkeletonRows count={10} className="px-4 md:pl-8" />}
          {error && (
            <div className="p-4 md:pl-8">
              <ErrorState error={error} onRetry={reload} />
            </div>
          )}
          {data && rows.length === 0 && (
            <div className="px-4 md:pl-8">
              <EmptyState title={query ? "Bu varlığı içeren çift yok" : "Liste eridi"} description={query ? "Aramayı gevşet." : "Yeni bağ ya da olay eklendikçe yeni çiftler burada belirir."} />
            </div>
          )}
          <ol>
            {rows.map((c, i) => (
              <ListRow
                key={pairKey(c)}
                id={`cift-${i}`}
                active={i === index}
                label={`${c.a.name} ve ${c.b.name}`}
                onOpen={() => {
                  setCurrentKey(pairKey(c));
                  setOpened(true);
                }}
                lead={<Checkbox checked={selection.has(pairKey(c))} onCheckedChange={(on) => selection.toggle(pairKey(c), on)} aria-label={`Çifti seç: ${c.a.name} ve ${c.b.name}`} />}
              >
                <span className="flex items-baseline justify-between gap-4">
                  <span className="min-w-0 break-words">
                    {c.a.name} <span className="text-text-tertiary">ve</span> {c.b.name}
                  </span>
                  <span className="shrink-0 text-right text-[0.8125rem] text-text-tertiary tabular-nums">
                    {c.shared_claim_count} iddia{c.shared_event_count > 0 && `, ${c.shared_event_count} olay`}
                  </span>
                </span>
              </ListRow>
            ))}
          </ol>
        </>
      }
      detail={
        current ? (
          <PairDetail key={pairKey(current)} pair={current} busy={busy} onCreate={(type, reversed) => decide([current], "CREATE", type, reversed)} onReject={() => decide([current], "REJECT")} />
        ) : (
          <p className="px-8 py-10 text-text-secondary">{loading ? "Yükleniyor…" : "Gösterilecek çift yok."}</p>
        )
      }
    />
  );
}

function PairDetail({ pair, busy, onCreate, onReject }: { pair: RelationPairCandidate; busy: boolean; onCreate: (type: string, reversed: boolean) => void; onReject: () => void }) {
  const [type, setType] = useState("");
  const [reversed, setReversed] = useState(false);
  const [from, to] = reversed ? [pair.b, pair.a] : [pair.a, pair.b];
  return (
    <DetailPane>
      <div className="grid gap-x-8 gap-y-3 max-lg:pr-10 sm:grid-cols-2">
        {[pair.a, pair.b].map((e) => (
          <div key={e.entity_id}>
            <Link href={`/entities/${e.entity_id}`} className="font-display text-xl font-medium break-words hover:underline hover:decoration-line-strong hover:underline-offset-4">
              {e.name}
            </Link>
            <p className="text-[0.8125rem] text-text-tertiary">{entityTypeLabel(e.entity_type)}</p>
          </div>
        ))}
      </div>
      <form
        className="flex flex-col gap-3 border-y border-line-strong/60 py-5"
        onSubmit={(e) => {
          e.preventDefault();
          onCreate(type, reversed);
        }}
      >
        <Label htmlFor="iliski-turu">İlişki</Label>
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium">{from.name}</span>
          <div className="w-44">
            <TypeCombo id="iliski-turu" value={type} onChange={setType} suggestions={TYPES} placeholder="Örnek: geliştirdi" />
          </div>
          <span className="font-medium">{to.name}</span>
          <button type="button" className="link ml-1 text-[0.8125rem] text-text-secondary" onClick={() => setReversed((r) => !r)}>
            Yönü çevir
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy || !type.trim()}>
            İlişkiyi kur <Kbd>B</Kbd>
          </Button>
          <Button type="button" variant="outline" disabled={busy} onClick={onReject}>
            İlgisiz <Kbd>I</Kbd>
          </Button>
        </div>
      </form>
      {pair.shared_events.length > 0 && (
        <section>
          <h3 className="section-title mb-1">Ortak olaylar</h3>
          <ul className="divide-y divide-line">
            {pair.shared_events.map((ev) => (
              <li key={ev.id} className="py-2">
                <Link href={`/events/${ev.id}`} className="hover:underline hover:decoration-line-strong hover:underline-offset-3">
                  {ev.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {pair.evidence.length > 0 && <section>
        <h3 className="section-title mb-1">Birlikte geçtikleri iddialar</h3>
        <ul className="divide-y divide-line">
          {pair.evidence.map((e) => (
            <li key={e.claim_id} className="py-2.5">
              <Link href={`/claims/view?id=${encodeURIComponent(e.claim_id)}`} className="leading-relaxed text-pretty text-text-secondary hover:text-foreground hover:underline hover:decoration-line-strong hover:underline-offset-3">
                {e.excerpt}
              </Link>
              <span className="mt-0.5 block text-[0.8125rem] text-text-tertiary">{roleText(e.kinds, pair.a.name, pair.b.name)}</span>
            </li>
          ))}
        </ul>
      </section>}
    </DetailPane>
  );
}

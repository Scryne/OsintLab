"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { errText, firstLine, fmtInt, matches, restLines } from "@/lib/format";
import { entityTypeLabel } from "@/lib/labels";
import { useApi } from "@/lib/use-api";
import { PageHeader, RawText } from "@/components/desk/page";
import { DetailPane, ListRow, SelectionBar, Workbench, useListKeys, useSelection } from "@/components/desk/workbench";
import { ConfidenceBadge } from "@/components/provenance/confidence";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";

const pairKey = (claimId: string, entityId: string) => `${claimId}::${entityId}`;

/** Bağ adayları: bir iddia tek bir şey hakkındadır ama birden çok varlığa değer. Karar iddia
 * ekseninde gruplu, çünkü metne bir kez bakıp bütün adları işaretlemek orada ucuz. */
export default function MentionsPage() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi(() => api.claims.mentionCandidates(), []);
  const [query, setQuery] = useState("");
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);

  const groups = useMemo(() => (data ?? []).filter((g) => matches(query, g.text, ...g.candidates.map((c) => c.name))), [data, query]);
  const matchedOn = useMemo(() => new Map(groups.flatMap((g) => g.candidates.map((c) => [pairKey(g.claim_id, c.entity_id), c.matched_on] as const))), [groups]);
  const total = (data ?? []).reduce((n, g) => n + g.candidates.length, 0);
  const selection = useSelection([...matchedOn.keys()]);
  const found = groups.findIndex((g) => g.claim_id === currentId);
  const index = found >= 0 ? found : 0;
  const current = groups[index] ?? null;
  const keysOf = (g: (typeof groups)[number]) => g.candidates.map((c) => pairKey(g.claim_id, c.entity_id));

  async function decide(keys: string[], action: "CONFIRM" | "REJECT") {
    if (!keys.length || busy) return;
    setBusy(true);
    try {
      const decisions = keys.map((k) => {
        const [claim_id, entity_id] = k.split("::");
        return { claim_id, entity_id, action, matched_on: matchedOn.get(k) };
      });
      const back = current?.claim_id ?? null;
      const res = await api.claims.decideMentions(decisions);
      if (current && keysOf(current).every((k) => keys.includes(k))) setCurrentId(groups[index + 1]?.claim_id ?? null);
      selection.clear();
      toast(action === "CONFIRM" ? `${fmtInt(res.confirmed)} bağ kuruldu.` : `${fmtInt(res.rejected)} öneri reddedildi.`, "success", {
        action: {
          label: "Geri al",
          onClick: async () => {
            try {
              await api.claims.decideMentions(decisions.map((d) => ({ ...d, action: "RESET" as const })));
              setCurrentId(back);
              reload();
            } catch (err) {
              toast(errText(err, "Karar geri alınamadı."), "error");
            }
          },
        },
      });
      reload();
    } catch (err) {
      toast(errText(err, "Karar kaydedilemedi."), "error");
    } finally {
      setBusy(false);
    }
  }

  /** Bölmede işaretli varsa yalnız onlar, yoksa iddianın bütün adayları. */
  const scope = current ? (keysOf(current).some(selection.has) ? keysOf(current).filter(selection.has) : keysOf(current)) : [];
  useListKeys({
    count: groups.length,
    index,
    setIndex: (i) => setCurrentId(groups[i].claim_id),
    keys: { b: () => decide(scope, "CONFIRM"), r: () => decide(scope, "REJECT") },
  });

  return (
    <Workbench
      listLabel="Bağ adayı olan iddialar"
      detailTitle={current ? firstLine(current.text, 80) : "İddia"}
      open={opened && !!current}
      onClose={() => setOpened(false)}
      header={
        <PageHeader
          title={!data ? "Bağ Adayları" : total ? `${fmtInt(data.length)} iddiada ${fmtInt(total)} varlık bağı bekliyor` : "Bekleyen bağ adayı yok"}
          lead="Bağladığın iddia o varlığın sayfasında ve Obsidian notunda görünür; öznesi olarak değil, adı geçen kayıt olarak."
        />
      }
      toolbar={
        <SelectionBar>
          <Checkbox checked={selection.all} indeterminate={selection.some && !selection.all} onCheckedChange={selection.setAll} aria-label="Görünen bütün bağ adaylarını seç" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Metin ya da varlık ara" aria-label="Bağ adaylarında ara" className="h-7 min-w-32 flex-1" />
          {selection.some && (
            <>
              <span className="text-[0.8125rem] tabular-nums">{fmtInt(selection.selected.length)} bağ seçili</span>
              <Button size="sm" disabled={busy} onClick={() => decide(selection.selected, "CONFIRM")}>
                Bağla
              </Button>
              <Button size="sm" variant="outline" disabled={busy} onClick={() => decide(selection.selected, "REJECT")}>
                Reddet
              </Button>
            </>
          )}
        </SelectionBar>
      }
      list={
        <>
          {loading && !data && <SkeletonRows count={8} className="px-4 md:pl-8" />}
          {error && (
            <div className="p-4 md:pl-8">
              <ErrorState error={error} onRetry={reload} />
            </div>
          )}
          {data && groups.length === 0 && (
            <div className="px-4 md:pl-8">
              <EmptyState title={query ? "Bu aramada aday yok" : "Liste eridi"} description={query ? "Aramayı gevşet." : "Yeni iddia ya da varlık eklendikçe adaylar burada belirir."} />
            </div>
          )}
          <ol>
            {groups.map((g, i) => {
              const n = keysOf(g).filter(selection.has).length;
              return (
                <ListRow
                  key={g.claim_id}
                  id={`iddia-${g.claim_id}`}
                  active={i === index}
                  label={firstLine(g.text)}
                  onOpen={() => {
                    setCurrentId(g.claim_id);
                    setOpened(true);
                  }}
                  lead={
                    <Checkbox
                      checked={n === g.candidates.length}
                      indeterminate={n > 0 && n < g.candidates.length}
                      onCheckedChange={(on) => keysOf(g).forEach((k) => selection.toggle(k, on))}
                      aria-label={`Bu iddianın bütün adaylarını seç: ${firstLine(g.text, 60)}`}
                    />
                  }
                >
                  <span className="line-clamp-2 leading-snug break-words">{firstLine(g.text)}</span>
                  <span className="mt-1 block text-[0.8125rem] text-text-secondary">{g.candidates.map((c) => c.name).join(", ")}</span>
                </ListRow>
              );
            })}
          </ol>
        </>
      }
      detail={
        current ? (
          <DetailPane
            key={current.claim_id}
            actions={
              <>
                <Button disabled={busy} onClick={() => decide(scope, "CONFIRM")}>
                  {scope.length === current.candidates.length ? "Hepsini bağla" : `${scope.length} varlığı bağla`} <Kbd>B</Kbd>
                </Button>
                <Button variant="outline" disabled={busy} onClick={() => decide(scope, "REJECT")}>
                  {scope.length === current.candidates.length ? "Hepsini reddet" : `${scope.length} öneriyi reddet`} <Kbd>R</Kbd>
                </Button>
              </>
            }
          >
            <div className="max-lg:pr-10">
              <h2 className="font-display text-xl leading-snug font-medium text-pretty break-words">
                <Link href={`/claims/view?id=${encodeURIComponent(current.claim_id)}`} className="hover:underline hover:decoration-line-strong hover:underline-offset-4">
                  {firstLine(current.text, 400)}
                </Link>
              </h2>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 text-[0.8125rem] text-text-secondary">
                <ConfidenceBadge state={current.knowledge_state} confidence={current.confidence} />
                {current.source_name}
                <span>{current.subject_name ? `Hakkında: ${current.subject_name}` : "Bir olay hakkında"}</span>
              </p>
            </div>
            <section>
              <h3 className="section-title border-b border-line pb-2">Adı geçen varlıklar</h3>
              <ul className="divide-y divide-line">
                {current.candidates.map((c) => {
                  const key = pairKey(current.claim_id, c.entity_id);
                  return (
                    <li key={key} className="flex items-center gap-3 py-2.5">
                      <Checkbox checked={selection.has(key)} onCheckedChange={(on) => selection.toggle(key, on)} aria-label={`Bağ adayı: ${c.name}`} />
                      <Link href={`/entities/${c.entity_id}`} className="min-w-0 flex-1 break-words hover:underline hover:decoration-line-strong hover:underline-offset-3">
                        {c.name}
                        {/* Eşleşme diğer ad üzerinden geldiyse söylenir, yoksa öneri denetlenemez. */}
                        {c.matched_on !== c.name && <span className="ml-2 text-text-tertiary">metinde “{c.matched_on}”</span>}
                      </Link>
                      <span className="text-[0.8125rem] text-text-tertiary">{entityTypeLabel(c.entity_type)}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
            {restLines(current.text) && <RawText className="max-h-96 overflow-y-auto">{restLines(current.text)}</RawText>}
          </DetailPane>
        ) : (
          <p className="px-8 py-10 text-text-secondary">{loading ? "Yükleniyor…" : "Gösterilecek iddia yok."}</p>
        )
      }
    />
  );
}

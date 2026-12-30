"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { errText, fmtInt, matches } from "@/lib/format";
import { entityTypeLabel, entityTypeSuggestions, entityTypeValue } from "@/lib/labels";
import { useApi } from "@/lib/use-api";
import type { ExtractedEntityCandidate } from "@/lib/types";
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
import { TabCount, Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";

const TYPES = entityTypeSuggestions(["Organization", "Person", "Company", "Location", "AI Model", "Product", "Domain", "Malware", "Tehdit Aktörü"]);

type Tab = "PENDING" | "DISMISSED" | "PROMOTED";

/** Varlık adayları: iddia metinlerinde özel ad gibi duran öbekler. Sistem "burada bir ad var" der;
 * varlık olup olmadığına ve türüne kullanıcı karar verir. Eleme kalıcıdır ama silmez. */
export default function EntityCandidatesPage() {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("PENDING");
  const [query, setQuery] = useState("");
  const [currentKey, setCurrentKey] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);

  // Tek çağrı: aday çıkarma her istekte bütün iddia metinlerini tarar.
  const { data, error, loading, reload } = useApi(() => api.entities.extractedCandidates(true), []);
  const counts = useMemo(() => {
    const c = { PENDING: 0, DISMISSED: 0, PROMOTED: 0 };
    for (const x of data ?? []) c[x.status] += 1;
    return c;
  }, [data]);
  const rows = useMemo(() => (data ?? []).filter((c) => c.status === tab && matches(query, c.name)), [data, tab, query]);
  const selection = useSelection(tab === "PENDING" ? rows.map((r) => r.key) : []);
  const found = rows.findIndex((r) => r.key === currentKey);
  const index = found >= 0 ? found : 0;
  const current = rows[index] ?? null;

  async function restore(keys: string[]) {
    try {
      await api.entities.restoreCandidates(keys);
      toast(keys.length === 1 ? "Aday listeye döndü." : `${keys.length} aday listeye döndü.`, "success");
      reload();
    } catch (err) {
      toast(errText(err, "Aday geri alınamadı."), "error");
    }
  }

  async function dismiss(keys: string[]) {
    if (!keys.length || busy) return;
    setBusy(true);
    try {
      const res = await api.entities.dismissCandidates(keys);
      const next = rows.slice(index + 1).find((r) => !keys.includes(r.key));
      setCurrentKey(next?.key ?? null);
      selection.clear();
      toast(`${fmtInt(res.dismissed)} aday elendi, bir daha önerilmez.`, "success", { action: { label: "Geri al", onClick: () => restore(keys) } });
      reload();
    } catch (err) {
      toast(errText(err, "Eleme tamamlanamadı."), "error");
    } finally {
      setBusy(false);
    }
  }

  useListKeys({
    count: rows.length,
    index,
    setIndex: (i) => setCurrentKey(rows[i].key),
    keys: {
      x: () => tab === "PENDING" && current && selection.toggle(current.key),
      e: () => tab === "PENDING" && dismiss(selection.some ? selection.selected : current ? [current.key] : []),
      v: () => {
        setOpened(true);
        setTimeout(() => document.getElementById("aday-ad")?.focus(), 30);
      },
    },
  });

  return (
    <Workbench
      listLabel="Varlık adayları"
      detailTitle={current?.name ?? "Aday"}
      open={opened && !!current}
      onClose={() => setOpened(false)}
      header={
        <PageHeader
          title={!data ? "Varlık Adayları" : counts.PENDING ? `${fmtInt(counts.PENDING)} ad varlık olabilir` : "Bekleyen varlık adayı yok"}
          lead="İddia metinlerinde özel ad gibi duran öbekler, geçtiği kaynak sayısına göre sıralı. Varlık olup olmadığına ve türüne sen karar verirsin."
        />
      }
      toolbar={
        <>
          <Tabs value={tab} onValueChange={(v) => v && setTab(v as Tab)}>
            <TabsList className="px-4 md:pl-8" aria-label="Aday durumu">
              <TabsTrigger value="PENDING">
                Bekleyen <TabCount value={counts.PENDING} />
              </TabsTrigger>
              <TabsTrigger value="PROMOTED">
                Varlık oldu <TabCount value={counts.PROMOTED} />
              </TabsTrigger>
              <TabsTrigger value="DISMISSED">
                Elendi <TabCount value={counts.DISMISSED} />
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <SelectionBar>
            {tab === "PENDING" && (
              <Checkbox checked={selection.all} indeterminate={selection.some && !selection.all} onCheckedChange={selection.setAll} aria-label="Görünen bütün adayları seç" />
            )}
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ad ara" aria-label="Adaylarda ara" className="h-7 min-w-32 flex-1" />
            {selection.some && (
              <Button size="sm" variant="outline" disabled={busy} onClick={() => dismiss(selection.selected)}>
                {selection.selected.length} adayı ele <Kbd>E</Kbd>
              </Button>
            )}
          </SelectionBar>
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
              <EmptyState
                title={query ? "Bu adla aday yok" : tab === "PENDING" ? "Liste eridi" : "Kayıt yok"}
                description={query ? "Aramayı gevşet." : tab === "PENDING" ? "Yeni gözlemler terfi ettikçe yeni adaylar burada belirir." : tab === "DISMISSED" ? "Elediğin adaylar burada durur ve geri alınabilir." : "Varlığa çevirdiğin adaylar burada listelenir."}
              />
            </div>
          )}
          <ol>
            {rows.map((c, i) => (
              <ListRow
                key={c.key}
                id={`aday-${i}`}
                active={i === index}
                label={c.name}
                onOpen={() => {
                  setCurrentKey(c.key);
                  setOpened(true);
                }}
                lead={tab === "PENDING" ? <Checkbox checked={selection.has(c.key)} onCheckedChange={(on) => selection.toggle(c.key, on)} aria-label={`Adayı seç: ${c.name}`} /> : undefined}
              >
                <span className="flex items-baseline justify-between gap-4">
                  <span className="min-w-0 break-words">{c.name}</span>
                  <span className="shrink-0 text-[0.8125rem] text-text-tertiary tabular-nums">
                    {c.source_count} kaynak, {c.claim_count} iddia
                  </span>
                </span>
              </ListRow>
            ))}
          </ol>
        </>
      }
      detail={
        current ? (
          <CandidateDetail key={current.key} candidate={current} busy={busy} onDismiss={() => dismiss([current.key])} onRestore={() => restore([current.key])} onPromoted={reload} />
        ) : (
          <p className="px-8 py-10 text-text-secondary">{loading ? "Yükleniyor…" : "Gösterilecek aday yok."}</p>
        )
      }
    />
  );
}

function CandidateDetail({
  candidate,
  busy,
  onDismiss,
  onRestore,
  onPromoted,
}: {
  candidate: ExtractedEntityCandidate;
  busy: boolean;
  onDismiss: () => void;
  onRestore: () => void;
  onPromoted: () => void;
}) {
  const toast = useToast();
  const [name, setName] = useState(candidate.name);
  const [type, setType] = useState(entityTypeLabel("Organization"));
  const [saving, setSaving] = useState(false);

  async function promote(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !type.trim() || saving) return;
    setSaving(true);
    try {
      await api.entities.promoteCandidates([{ key: candidate.key, name: name.trim(), entity_type: entityTypeValue(type) }]);
      toast(`${name.trim()} varlıklara eklendi.`, "success");
      onPromoted();
    } catch (err) {
      toast(errText(err, "Varlık eklenemedi."), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <DetailPane>
      <div className="max-lg:pr-10">
        <h2 className="font-display text-xl font-medium break-words">{candidate.name}</h2>
        <p className="mt-1.5 text-text-secondary">
          {candidate.source_count} kaynakta, {candidate.claim_count} iddiada geçiyor: {candidate.source_names.join(", ")}
        </p>
      </div>
      {candidate.status === "PENDING" && (
        <form onSubmit={promote} className="flex flex-col gap-4 border-y border-line-strong/60 py-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="aday-ad">Varlığın adı</Label>
              <Input id="aday-ad" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="aday-tur">Türü</Label>
              <TypeCombo id="aday-tur" value={type} onChange={setType} suggestions={TYPES} placeholder="Örnek: Şirket" />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={saving || !name.trim() || !type.trim()}>
              {saving ? "Ekleniyor…" : "Varlık olarak ekle"} <Kbd>V</Kbd>
            </Button>
            <Button type="button" variant="outline" disabled={busy} onClick={onDismiss}>
              Ele <Kbd>E</Kbd>
            </Button>
          </div>
        </form>
      )}
      {candidate.status === "DISMISSED" && (
        <div>
          <Button variant="outline" onClick={onRestore}>
            Listeye geri al
          </Button>
        </div>
      )}
      {candidate.status === "PROMOTED" && candidate.promoted_entity_id && (
        <Link href={`/entities/${candidate.promoted_entity_id}`} className="link self-start">
          Varlığa git
        </Link>
      )}
      <section>
        <h3 className="section-title mb-1">Nerede geçiyor</h3>
        <ul className="divide-y divide-line">
          {candidate.evidence.map((ev) => (
            <li key={ev.claim_id} className="py-2.5 leading-relaxed text-pretty text-text-secondary">
              <Link href={`/claims/view?id=${encodeURIComponent(ev.claim_id)}`} className="hover:text-foreground hover:underline hover:decoration-line-strong hover:underline-offset-3">
                <Highlight text={ev.excerpt} term={candidate.name} />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </DetailPane>
  );
}

function Highlight({ text, term }: { text: string; term: string }) {
  const i = text.indexOf(term);
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark className="bg-transparent font-medium text-foreground">{term}</mark>
      {text.slice(i + term.length)}
    </>
  );
}

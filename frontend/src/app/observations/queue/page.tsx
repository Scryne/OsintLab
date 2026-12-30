"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ExternalLink, FileText } from "lucide-react";
import { api } from "@/lib/api";
import { errText, firstLine, fmtDateTime, fmtInt, fmtRelative, fmtScore, hostOf, matches, restLines } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import type { ObservationQueue, QueueItem, QueueStats } from "@/lib/types";
import { PageHeader, RawText } from "@/components/desk/page";
import { SignalAccount, SignalMeter } from "@/components/desk/signal";
import { DetailPane, ListRow, SelectionBar, Workbench, useListKeys, useSelection } from "@/components/desk/workbench";
import { InjectionWarning } from "@/components/provenance/injection-warning";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Disclosure } from "@/components/ui/disclosure";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { TabCount, Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { BulkPromoteDialog } from "./bulk-promote";
import { QuickPromote } from "./quick-promote";

type View = "shortlist" | "high" | "all" | "noise";

/** `triage.HIGH_SIGNAL_THRESHOLD`; yanıt gelince `high_signal_threshold` esas alınır. */
const DEFAULT_THRESHOLD = 0.4;
const PAGE_SIZE = 100;

const EMPTY: Record<View, string> = {
  shortlist: "Bugünün kısa listesi boş. Eşiğin üstünde bekleyen haber kalmadı; istersen tümüne bak.",
  high: "Eşiğin üstünde bekleyen gözlem yok.",
  all: "Bekleyen gözlem yok. Biriken her kayıt ya iddiaya dönüştü ya da elendi.",
  noise: "Eşiğin altında bekleyen gözlem yok.",
};

export default function QueuePage() {
  const toast = useToast();
  const [view, setView] = useState<View>("shortlist");
  const [grouped, setGrouped] = useState(true);
  const [host, setHost] = useState("all");
  const [query, setQuery] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [lastDismissed, setLastDismissed] = useState<string[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);

  const { data, error, loading, reload } = useApi<ObservationQueue>(
    () =>
      api.observations.queue({
        limit: 1000,
        view: view === "shortlist" ? "shortlist" : grouped ? "stories" : "all",
        host: host === "all" ? undefined : host,
        minScore: view === "high" ? DEFAULT_THRESHOLD : undefined,
        maxScore: view === "noise" ? DEFAULT_THRESHOLD : undefined,
      }),
    [view, host, grouped]
  );
  const threshold = data?.high_signal_threshold ?? DEFAULT_THRESHOLD;

  const matching = useMemo(() => (data?.items ?? []).filter((i) => matches(query, i.raw_content, i.source_url)), [data, query]);

  // Satırlar dilim dilim çizilir; "görünen" çizilen dilimdir, seçim ondan taşmaz.
  const filterKey = `${view}|${host}|${query}|${grouped}`;
  const [shownCount, setShownCount] = useState(PAGE_SIZE);
  const [shownFor, setShownFor] = useState(filterKey);
  if (shownFor !== filterKey) {
    setShownFor(filterKey);
    setShownCount(PAGE_SIZE);
  }
  const items = useMemo(() => matching.slice(0, shownCount), [matching, shownCount]);
  const hidden = matching.length - items.length;

  const selection = useSelection(items.map((i) => i.id));
  const selectedItems = items.filter((i) => selection.has(i.id));
  // Haber satırı temsil ettiği bütün kayıtlar için karar taşır.
  const membersOf = (list: QueueItem[]) => [...new Set(list.flatMap((i) => (view !== "shortlist" && !grouped ? [i.id] : i.story_ids.length ? i.story_ids : [i.id])))];
  const selectedCount = membersOf(selectedItems).length;

  const found = items.findIndex((i) => i.id === currentId);
  const index = found >= 0 ? found : 0;
  const current = items[index] ?? null;

  function select(i: number) {
    if (items[i]) setCurrentId(items[i].id);
  }
  /** Karar verilince seçim bir sonraki kayda geçer. */
  function advance(removed: Set<string>) {
    const next = items.slice(index + 1).find((i) => !removed.has(i.id)) ?? items.slice(0, index).reverse().find((i) => !removed.has(i.id));
    setCurrentId(next?.id ?? null);
    if (!next) setOpened(false);
  }

  async function undo(ids: string[]) {
    try {
      const res = await api.observations.undismiss(ids);
      toast(`${fmtInt(res.dismissed)} gözlem kuyruğa geri alındı.`, "success");
      setLastDismissed([]);
      reload();
    } catch (err) {
      toast(errText(err, "Eleme geri alınamadı."), "error");
    }
  }

  async function dismiss(list: QueueItem[]) {
    if (!list.length || busy) return;
    const ids = membersOf(list);
    setBusy(true);
    try {
      const res = await api.observations.dismiss(ids, reason.trim() || null);
      const gone = ids.filter((id) => !res.skipped.includes(id));
      advance(new Set(list.map((i) => i.id)));
      setLastDismissed(gone);
      selection.clear();
      setReason("");
      toast(
        `${fmtInt(res.dismissed)} gözlem elendi.${res.skipped.length ? ` ${res.skipped.length} tanesi zaten iddia ürettiği için kaldı.` : ""}`,
        "success",
        gone.length ? { action: { label: "Geri al", onClick: () => undo(gone) } } : undefined
      );
      reload();
    } catch (err) {
      toast(errText(err, "Eleme tamamlanamadı."), "error");
    } finally {
      setBusy(false);
    }
  }

  useListKeys({
    count: items.length,
    index,
    setIndex: select,
    keys: {
      x: () => current && selection.toggle(current.id),
      e: () => dismiss(selection.some ? selectedItems : current ? [current] : []),
      t: () => {
        setOpened(true);
        setTimeout(() => document.getElementById("terfi-kaynak")?.scrollIntoView({ block: "center" }), 0);
        setTimeout(() => (document.getElementById("terfi-onay") ?? document.getElementById("terfi-kaynak"))?.focus(), 30);
      },
    },
  });

  const stats = data?.stats;
  return (
    <Workbench
      listLabel="Bekleyen gözlemler"
      detailTitle={current ? firstLine(current.raw_content, 80) : "Gözlem"}
      open={opened && !!current}
      onClose={() => setOpened(false)}
      header={
        <PageHeader
          title={stats ? headline(stats) : "Terfi Kuyruğu"}
          lead={stats && <QueueHealth stats={stats} threshold={threshold} />}
          actions={
            lastDismissed.length > 0 && (
              <Button variant="outline" size="sm" onClick={() => undo(lastDismissed)}>
                Son elemeyi geri al ({fmtInt(lastDismissed.length)})
              </Button>
            )
          }
        />
      }
      toolbar={
        <>
          <Tabs value={view} onValueChange={(v) => v && setView(v as View)}>
            <TabsList className="px-4 md:pl-8" aria-label="Kuyruk görünümü">
              <TabsTrigger value="shortlist">
                Kısa liste <TabCount value={stats?.shortlist} />
              </TabsTrigger>
              <TabsTrigger value="high">
                Eşik üstü <TabCount value={stats?.high_signal} />
              </TabsTrigger>
              <TabsTrigger value="noise">
                Eşik altı <TabCount value={stats?.noise} />
              </TabsTrigger>
              <TabsTrigger value="all">
                Tümü <TabCount value={stats?.pending} />
              </TabsTrigger>
            </TabsList>
          </Tabs>
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2 md:pl-8">
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Metinde ara" aria-label="Kuyrukta ara" className="h-7 min-w-32 flex-1" />
            <Select value={host} onValueChange={(v) => v && setHost(v)}>
              <SelectTrigger size="sm" className="w-44" aria-label="Siteye göre süz">
                <SelectValue>{(v: string) => <span className="truncate">{v === "all" ? "Bütün siteler" : v}</span>}</SelectValue>
              </SelectTrigger>
              <SelectContent className="min-w-64">
                <SelectItem value="all">Bütün siteler</SelectItem>
                {(stats?.hosts ?? []).map((h) => (
                  <SelectItem key={h.host} value={h.host}>
                    <span className="flex-1">{h.host}</span>
                    <span className="text-text-tertiary tabular-nums">
                      {h.count}
                      {h.high_signal > 0 && `, ${h.high_signal} eşik üstü`}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {view !== "shortlist" && (
              <label className="flex cursor-pointer items-center gap-2 text-[0.8125rem] text-text-secondary">
                <Checkbox checked={grouped} onCheckedChange={setGrouped} aria-label="Aynı haberi tek satırda topla" />
                Haberleri topla
              </label>
            )}
          </div>
          <SelectionBar>
            <Checkbox
              checked={selection.all}
              indeterminate={selection.some && !selection.all}
              onCheckedChange={selection.setAll}
              aria-label={selection.all ? "Görünen gözlemlerin seçimini kaldır" : "Görünen bütün gözlemleri seç"}
            />
            {selection.some ? (
              <>
                <span className="text-[0.8125rem] tabular-nums">{fmtInt(selectedCount)} gözlem seçili</span>
                <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Eleme gerekçesi (isteğe bağlı)" aria-label="Eleme gerekçesi" className="h-7 min-w-40 flex-1" />
                <Button size="sm" variant="outline" disabled={busy} onClick={() => dismiss(selectedItems)}>
                  Ele <Kbd>E</Kbd>
                </Button>
                <BulkPromoteDialog items={selectedItems} onDone={reload} />
              </>
            ) : (
              <span className="text-[0.8125rem] text-text-secondary tabular-nums">
                {data ? `${fmtInt(matching.length)} ${view === "shortlist" || grouped ? "haber" : "gözlem"}` : "Yükleniyor…"}
                {data && data.matched > data.items.length && ` (ilk ${fmtInt(data.items.length)}, toplam ${fmtInt(data.matched)})`}
              </span>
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
          {data && matching.length === 0 && (
            <div className="px-4 md:pl-8">
              <EmptyState
                title={query || host !== "all" ? "Bu süzgeçte gözlem yok" : "Burada bekleyen yok"}
                description={query || host !== "all" ? "Aramayı ya da site süzgecini gevşet." : EMPTY[view]}
                action={
                  query || host !== "all" ? (
                    <Button size="sm" variant="outline" onClick={() => (setQuery(""), setHost("all"))}>
                      Süzgeci temizle
                    </Button>
                  ) : view === "shortlist" && (stats?.pending ?? 0) > 0 ? (
                    <Button size="sm" variant="outline" onClick={() => setView("all")}>
                      Tümünü göster
                    </Button>
                  ) : undefined
                }
              />
            </div>
          )}
          <ol>
            {items.map((item, i) => (
              <ListRow
                key={item.id}
                id={`gozlem-${item.id}`}
                active={i === index}
                label={firstLine(item.raw_content)}
                onOpen={() => {
                  setCurrentId(item.id);
                  setOpened(true);
                }}
                lead={<Checkbox checked={selection.has(item.id)} onCheckedChange={(on) => selection.toggle(item.id, on)} aria-label={`Seç: ${firstLine(item.raw_content, 80)}`} />}
              >
                <span className="flex items-start gap-4">
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 leading-snug break-words">{firstLine(item.raw_content)}</span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2.5 text-[0.8125rem] text-text-tertiary">
                      <span className="max-w-48 truncate">{item.host ?? item.from_evidence?.file_name ?? "elle girildi"}</span>
                      <span>{fmtRelative(item.observed_at ?? item.created_at)}</span>
                      {(view === "shortlist" || grouped) && item.story_ids.length > 1 && (
                        <span className="text-text-secondary">
                          {item.story_hosts.length > 1 ? `${item.story_hosts.length} site` : `${item.story_ids.length} sürüm`}
                        </span>
                      )}
                      {item.matched_entities[0] && <span className="truncate text-text-secondary">{item.matched_entities[0].name}</span>}
                    </span>
                  </span>
                  <SignalMeter score={item.signal_score} threshold={threshold} className="mt-0.5" />
                </span>
              </ListRow>
            ))}
          </ol>
          {hidden > 0 && (
            <div className="px-4 py-4 md:pl-8">
              <Button variant="outline" size="sm" onClick={() => setShownCount((n) => n + PAGE_SIZE)}>
                {Math.min(PAGE_SIZE, hidden)} gözlem daha göster
              </Button>
            </div>
          )}
        </>
      }
      detail={
        current ? (
          <QueueDetail
            key={current.id}
            item={current}
            threshold={threshold}
            busy={busy}
            onDismiss={() => dismiss([current])}
            onDone={() => {
              advance(new Set([current.id]));
              reload();
            }}
          />
        ) : (
          <p className="px-8 py-10 text-text-secondary">{loading ? "Yükleniyor…" : "Gösterilecek gözlem yok."}</p>
        )
      }
    />
  );
}

function headline(s: QueueStats): string {
  if (s.pending === 0) return "Kuyruk boş";
  if (s.shortlist === 0) return `${fmtInt(s.pending)} gözlem bekliyor, hiçbiri kısa listeye girmedi`;
  return `Bugün bakmaya değer ${fmtInt(s.shortlist)} haber var`;
}

function QueueHealth({ stats, threshold }: { stats: QueueStats; threshold: number }) {
  const decided = stats.total ? Math.round(((stats.total - stats.pending) / stats.total) * 100) : 0;
  return (
    <>
      {fmtInt(stats.pending)} gözlem {fmtInt(stats.stories)} habere toplanıyor, {fmtInt(stats.high_signal)} tanesi {fmtScore(threshold)} eşiğinin üstünde.{" "}
      {stats.oldest_pending_age_days != null && stats.oldest_pending_age_days > 0 && `En eskisi ${stats.oldest_pending_age_days} gündür bekliyor. `}
      Bugüne dek toplanan {fmtInt(stats.total)} gözlemin %{decided}
      {"’"}i karara bağlandı.
      {stats.aging_enabled && stats.aging_low_signal_days != null && (
        <>
          {" "}
          Bakılmayan kayıt {stats.aging_low_signal_days} gün (eşik üstü {stats.aging_high_signal_days} gün) sonra kendiliğinden elenir; silinmez,{" "}
          <Link href="/observations" className="link">
            Gözlemler
          </Link>
          {" sayfasından geri alınır."}
          {stats.aging_last_dismissed > 0 && ` Son turda ${fmtInt(stats.aging_last_dismissed)} kayıt yaşlandı.`}
        </>
      )}
    </>
  );
}

function QueueDetail({
  item,
  threshold,
  busy,
  onDismiss,
  onDone,
}: {
  item: QueueItem;
  threshold: number;
  busy: boolean;
  onDismiss: () => void;
  onDone: () => void;
}) {
  const body = restLines(item.raw_content);
  const others = item.story_ids.length - 1;
  return (
    <DetailPane>
      <div className="max-lg:pr-10">
        <h2 className="font-display text-xl leading-snug font-medium text-pretty break-words">{firstLine(item.raw_content, 400)}</h2>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.8125rem] text-text-secondary">
          {item.source_url ? (
            <a href={item.source_url} target="_blank" rel="noreferrer noopener" className="link inline-flex items-center gap-1">
              {hostOf(item.source_url)}
              <ExternalLink aria-hidden className="size-3" />
            </a>
          ) : (
            !item.from_evidence && <span>Elle girildi</span>
          )}
          {item.from_evidence && (
            <span className="inline-flex items-center gap-1">
              <FileText aria-hidden className="size-3.5" />
              {item.from_evidence.file_name ?? "Belge"}, sayfa {item.from_evidence.page_from}
            </span>
          )}
          <span>{fmtDateTime(item.observed_at ?? item.created_at)}</span>
          {item.text_source === "ocr" && <span className="text-priority-medium-text">OCR ile okundu, metni denetle</span>}
          {item.prior_decision && <span>{item.prior_decision === "DISMISSED" ? "Bu sayfanın önceki sürümünü elemiştin" : "Bu sayfanın önceki sürümünü tutmuştun"}</span>}
        </p>
        {others > 0 && (
          <p className="mt-2 text-[0.8125rem] text-text-secondary">
            Aynı haberin {others} kaydı daha var{item.story_hosts.length > 1 && `: ${item.story_hosts.join(", ")}`}. Haber topluyken eleme hepsine uygulanır, terfi yalnızca bu kayda.
          </p>
        )}
      </div>

      <InjectionWarning hits={item.injection_hits} />

      <section aria-label="Karar" className="border-y border-line-strong/60 py-5">
        <QuickPromote item={item} onDone={onDone}>
          <Button type="button" variant="outline" disabled={busy} onClick={onDismiss}>
            Ele <Kbd>E</Kbd>
          </Button>
        </QuickPromote>
      </section>

      <section aria-label="Sinyal hesabı">
        <h3 className="section-title mb-1">Neden bu sırada?</h3>
        <SignalAccount reasons={item.signal_reasons} score={item.signal_score} threshold={threshold} />
      </section>

      {body && (
        <Disclosure defaultOpen={body.length < 1500} label={`Ham metin, ${fmtInt(item.raw_content.length)} karakter`}>
          <RawText className="max-h-96 overflow-y-auto">{body}</RawText>
        </Disclosure>
      )}
      {item.source_url && <p className="font-mono text-xs break-all text-text-tertiary">{item.source_url}</p>}
    </DetailPane>
  );
}

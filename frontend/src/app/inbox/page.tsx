"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { errText, firstLine, fmtDateTime, fmtInt, fmtRelative } from "@/lib/format";
import { statusLabel } from "@/lib/labels";
import { selectorHref } from "@/lib/types-pivot";
import { useApi } from "@/lib/use-api";
import { bildirim } from "@/lib/bildirim";
import type { InboxItem, InboxStatus, Priority } from "@/lib/types";
import { PageHeader } from "@/components/desk/page";
import { DetailPane, ListRow, Workbench, useListKeys } from "@/components/desk/workbench";
import { PRIORITY_TEXT_VAR, PRIORITY_LABEL_TR, PRIORITY_ORDER, PriorityBadge } from "@/components/provenance/priority";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CONFIDENCE_LABEL_TR } from "@/components/provenance/confidence";
import { ConfidenceExplain } from "@/components/provenance/confidence-explain";
import { Skeleton, SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { TabCount, Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";

const TARGET: Record<string, { href: (id: string) => string; label: string }> = {
  Entity: { href: (id) => `/entities/${id}`, label: "Varlığa git" },
  Event: { href: (id) => `/events/${id}`, label: "Olaya git" },
  Investigation: { href: (id) => `/investigations/${id}`, label: "Soruşturmaya git" },
  Source: { href: (id) => `/sources/${id}`, label: "Kaynağa git" },
  Selector: { href: selectorHref, label: "Seçiciye git" },
};

/** Q14: karar kaydedilir, puanlamayı kendiliğinden değiştirmez. */
const ACTIONS: { status: InboxStatus; label: string; key: string; hint: string }[] = [
  { status: "CONFIRMED", label: "Onayla", key: "o", hint: "Bildirim doğru, gereği yapıldı" },
  { status: "INVESTIGATING", label: "Araştır", key: "a", hint: "Bu bildirimden bir soruşturma açar" },
  { status: "FOLLOWED", label: "Takip et", key: "t", hint: "Açık kalsın, dönüp bakacağım" },
  { status: "REJECTED", label: "Reddet", key: "r", hint: "Bildirim yanlış" },
  { status: "IGNORED", label: "Yoksay", key: "y", hint: "Doğru ama önemsiz" },
];

type View = "new" | "all";

export default function InboxPage() {
  return (
    <Suspense>
      <Inbox />
    </Suspense>
  );
}

function Inbox() {
  const toast = useToast();
  const router = useRouter();
  const wanted = useSearchParams().get("id");
  const [view, setView] = useState<View>("new");
  const [currentId, setCurrentId] = useState<string | null>(wanted);
  const [opened, setOpened] = useState(Boolean(wanted));
  const [busy, setBusy] = useState(false);

  // Eşik sunucuda saklanır: menüdeki sayaç da aynı eşiği kullanır.
  const settings = useApi(() => api.inbox.getSettings(), []);
  const [chosen, setChosen] = useState<Priority | null>(null);
  const minPriority = chosen ?? (settings.data?.min_priority as Priority | undefined) ?? "INFO";
  const { data, error, loading, reload, updatedAt } = useApi(() => api.inbox.list({ min_priority: minPriority }), [minPriority], { pollMs: 30_000 });

  const claims = useApi(() => api.claims.list(), []);

  const fresh = (data ?? []).filter((i) => i.status === "NEW");
  // Karar verilen kayıt, seçili kaldığı sürece "Yeni" listesinde durur: elinin altından kaymasın.
  const items = view === "new" ? (data ?? []).filter((i) => i.status === "NEW" || i.id === currentId) : (data ?? []);
  const found = items.findIndex((i) => i.id === currentId);
  const index = found >= 0 ? found : 0;
  const current = items[index] ?? null;

  async function changeThreshold(p: Priority) {
    setChosen(p);
    try {
      await api.inbox.updateSettings(p);
    } catch (err) {
      toast(errText(err, "Eşik kaydedilemedi."), "error");
    }
  }

  async function setStatus(item: InboxItem, status: InboxStatus) {
    const before = item.status;
    setBusy(true);
    try {
      await api.inbox.updateStatus(item.id, status);
      const next = items.slice(index + 1).find((i) => i.status === "NEW") ?? items.find((i) => i.status === "NEW" && i.id !== item.id);
      if (view === "new" && next) setCurrentId(next.id);
      toast(`${statusLabel("inbox", status)}: ${firstLine(bildirim(item, claims.data).konu, 60)}`, "success", {
        action: {
          label: "Geri al",
          onClick: async () => {
            try {
              await api.inbox.updateStatus(item.id, before);
              setCurrentId(item.id);
              reload();
            } catch (err) {
              toast(errText(err, "Karar geri alınamadı."), "error");
            }
          },
        },
      });
      reload();
    } catch (err) {
      toast(errText(err, "Durum güncellenemedi."), "error");
    } finally {
      setBusy(false);
    }
  }

  /** Bildirimden soruşturma açar, hedefini kapsama ekler ve oraya götürür. Açıldıktan sonraki bir
   * adım düşerse yine de soruşturmaya gidilir; yeniden denemek ikinci bir kayıt açardı. */
  async function investigate(item: InboxItem) {
    setBusy(true);
    let createdId: string | null = null;
    try {
      const investigation = await api.investigations.create({
        title: firstLine(item.title, 120),
        research_question: `Bu bildirim ne anlama geliyor? (${statusLabel("inboxItem", item.item_type)})`,
      });
      createdId = investigation.id;
      if (item.target_type === "Entity") await api.investigations.addEntity(investigation.id, item.target_id);
      else if (item.target_type === "Event") await api.investigations.addEvent(investigation.id, item.target_id);
      await api.inbox.updateStatus(item.id, "INVESTIGATING");
      toast(`Soruşturma açıldı: ${investigation.title}`, "success");
      router.push(`/investigations/${investigation.id}`);
    } catch (err) {
      const why = errText(err, "bilinmeyen hata");
      if (createdId) {
        toast(`Soruşturma açıldı ama kapsamı eklenemedi (${why}). Kapsamı sayfasından ekleyebilirsin.`, "error");
        router.push(`/investigations/${createdId}`);
      } else {
        toast(`Soruşturma açılamadı: ${why}`, "error");
      }
    } finally {
      setBusy(false);
    }
  }

  const act = (item: InboxItem, status: InboxStatus) => (status === "INVESTIGATING" ? investigate(item) : setStatus(item, status));

  useListKeys({
    count: items.length,
    index,
    setIndex: (i) => setCurrentId(items[i].id),
    keys: Object.fromEntries(ACTIONS.map((a) => [a.key, () => current && !busy && act(current, a.status)])),
  });

  const top = PRIORITY_ORDER.map((p) => ({ p, n: fresh.filter((i) => i.priority === p).length })).filter((x) => x.n);

  return (
    <Workbench
      listLabel="Bildirimler"
      detailTitle={current ? firstLine(current.title, 80) : "Bildirim"}
      open={opened && !!current}
      onClose={() => setOpened(false)}
      header={
        <PageHeader
          title={!data ? "Gelen Kutusu" : fresh.length ? `${fmtInt(fresh.length)} yeni bildirim` : "Yeni bildirim yok"}
          lead={
            <span className="flex flex-wrap items-center gap-x-4 gap-y-1">
              {top.map(({ p, n }) => (
                <span key={p} className="inline-flex items-center gap-1.5 tabular-nums">
                  <span aria-hidden className="size-2 rounded-full" style={{ backgroundColor: PRIORITY_TEXT_VAR[p] }} />
                  {n} {PRIORITY_LABEL_TR[p].toLocaleLowerCase("tr")}
                </span>
              ))}
              <LiveIndicator updatedAt={updatedAt} />
            </span>
          }
          actions={
            <Select
              value={minPriority}
              items={Object.fromEntries(PRIORITY_ORDER.map((p) => [p, thresholdLabel(p)]))}
              onValueChange={(v) => v && changeThreshold(v as Priority)}
            >
              <SelectTrigger aria-label="Gösterilecek en düşük öncelik">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PRIORITY_ORDER.map((p) => (
                  <SelectItem key={p} value={p}>
                    {thresholdLabel(p)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          }
        />
      }
      toolbar={
        <Tabs value={view} onValueChange={(v) => v && setView(v as View)}>
          <TabsList className="border-b-0 px-4" aria-label="Bildirim görünümü">
            <TabsTrigger value="new">
              Yeni <TabCount value={fresh.length} />
            </TabsTrigger>
            <TabsTrigger value="all">
              Tümü <TabCount value={data?.length} />
            </TabsTrigger>
          </TabsList>
        </Tabs>
      }
      list={
        <>
          {loading && !data && <SkeletonRows count={8} className="px-4" />}
          {error && (
            <div className="p-4">
              <ErrorState error={error} onRetry={reload} />
            </div>
          )}
          {data && items.length === 0 && (
            <div className="px-4">
              <EmptyState
                title={view === "new" ? "Yeni bildirim yok" : "Gelen Kutusu boş"}
                description={minPriority === "INFO" ? "İzlediğin bir varlık, kaynak ya da seçicide değişiklik olduğunda buraya düşer." : `Öncelik süzgeci “${thresholdLabel(minPriority)}”. Daha düşük bildirimler gizli.`}
                action={
                  minPriority !== "INFO" ? (
                    <Button size="sm" variant="outline" onClick={() => changeThreshold("INFO")}>
                      Bütün öncelikleri göster
                    </Button>
                  ) : undefined
                }
              />
            </div>
          )}
          <ol>
            {items.map((item, i) => {
              const { konu, ne } = bildirim(item, claims.data);
              return (
              <ListRow
                key={item.id}
                id={`bildirim-${item.id}`}
                active={i === index}
                onOpen={() => {
                  setCurrentId(item.id);
                  setOpened(true);
                }}
                lead={<span aria-hidden className="mt-1.5 block size-2 rounded-full" style={{ backgroundColor: PRIORITY_TEXT_VAR[item.priority], opacity: item.status === "NEW" ? 1 : 0.45 }} />}
              >
                <span className={`line-clamp-2 leading-snug wrap-anywhere ${item.status === "NEW" ? "" : "text-text-secondary"}`}>
                  <span className="sr-only">{PRIORITY_LABEL_TR[item.priority]} öncelik: </span>
                  {konu}
                </span>
                <span className="mt-1 flex flex-wrap gap-x-2.5 text-sm wrap-anywhere text-text-tertiary">
                  <span className="text-text-secondary">{ne}</span>
                  <span>{fmtRelative(item.created_at)}</span>
                  {item.status !== "NEW" && <span className="text-text-secondary">{statusLabel("inbox", item.status)}</span>}
                </span>
              </ListRow>
              );
            })}
          </ol>
        </>
      }
      detail={
        current ? (
          <DetailPane
            key={current.id}
            actions={ACTIONS.map((a, i) => (
              <Button
                key={a.status}
                title={a.hint}
                variant={current.status === a.status ? "secondary" : i === 0 && current.status === "NEW" ? "default" : "outline"}
                aria-pressed={current.status === a.status}
                disabled={busy}
                onClick={() => act(current, a.status)}
              >
                {a.label} <Kbd>{a.key.toLocaleUpperCase("tr")}</Kbd>
              </Button>
            ))}
          >
            <InboxDetail item={current} />
          </DetailPane>
        ) : (
          <p className="px-8 py-10 text-text-secondary">{loading ? "Yükleniyor…" : "Gösterilecek bildirim yok."}</p>
        )
      }
    />
  );
}

const thresholdLabel = (p: Priority) => (p === "CRITICAL" ? "Yalnız kritik" : p === "INFO" ? "Bütün öncelikler" : `${PRIORITY_LABEL_TR[p]} ve üstü`);

function LiveIndicator({ updatedAt }: { updatedAt: Date | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => window.clearInterval(t);
  }, []);
  if (!updatedAt) return null;
  return <span className="text-sm text-text-tertiary tabular-nums">Güncellendi: {fmtRelative(updatedAt, Math.max(now, updatedAt.getTime()))}</span>;
}

function InboxDetail({ item }: { item: InboxItem }) {
  const target = TARGET[item.target_type];
  const d = item.detail;
  const headlines = Array.isArray(d.headlines) ? (d.headlines as string[]) : [];
  const ids = Array.isArray(d.observation_ids) ? (d.observation_ids as string[]) : [];
  const matched = Array.isArray(d.matched_entities) ? (d.matched_entities as { id: string; name: string }[]) : [];
  const changes = Array.isArray(d.changes) ? (d.changes as { code: string; text: string }[]) : [];
  const failure = typeof d.error === "string" ? d.error : null;

  return (
    <>
      <div className="max-lg:pr-10">
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-text-secondary">
          <PriorityBadge priority={item.priority} />
          {statusLabel("inboxItem", item.item_type)}
          <span className="text-text-tertiary">{fmtDateTime(item.created_at)}</span>
        </p>
        <h2 className="mt-3 font-display text-xl leading-snug font-medium text-pretty wrap-anywhere">{item.title}</h2>
        <p className="mt-3 flex flex-wrap gap-x-5 text-text-secondary">
          {target && (
            <Link href={target.href(item.target_id)} className="link">
              {target.label}
            </Link>
          )}
          {item.status !== "NEW" && (
            <span>
              {statusLabel("inbox", item.status)}
              {item.actioned_at && `, ${fmtRelative(item.actioned_at)}`}
            </span>
          )}
        </p>
      </div>

      {typeof d.claim_id === "string" && <ClaimNotice claimId={d.claim_id} />}

      {failure && (
        <section>
          <h3 className="section-title mb-2">Neden başarısız oldu</h3>
          <p className="leading-relaxed text-pretty text-text-secondary">{failure}</p>
          {typeof d.url === "string" && <p className="mt-2 font-mono text-xs break-all text-text-tertiary">{d.url}</p>}
        </section>
      )}

      {matched.length > 0 && (
        <section>
          <h3 className="section-title mb-2">Adı geçen varlıklar</h3>
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            {matched.map((m) => (
              <Link key={m.id} href={`/entities/${m.id}`} className="link">
                {m.name}
              </Link>
            ))}
          </p>
        </section>
      )}

      {headlines.length > 0 && (
        <section>
          <h3 className="section-title mb-1">Gelen başlıklar</h3>
          <ul className="divide-y divide-line">
            {headlines.map((h, i) => (
              <li key={i} className="py-2 leading-snug text-pretty text-text-secondary">
                {h}
              </li>
            ))}
          </ul>
          {ids.length > 0 && (
            <Link href={`/observations?ids=${ids.join(",")}`} className="link mt-2 inline-block text-text-secondary">
              {ids.length === 1 ? "Gözlemi aç" : `${ids.length} gözlemin tümünü aç`}
            </Link>
          )}
        </section>
      )}

      {changes.length > 0 && (
        <section>
          <h3 className="section-title mb-1">Ne değişti</h3>
          {Boolean(d.module_label ?? d.module) && <p className="text-sm text-text-tertiary">{String(d.module_label ?? d.module)}</p>}
          <ul className="divide-y divide-line">
            {changes.map((c) => (
              <li key={c.code + c.text} className="py-2 font-mono text-xs leading-relaxed wrap-anywhere">
                {c.text}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

/** Bildirimin söz ettiği iddia: metni ve puanının bugünkü hesabı. */
function ClaimNotice({ claimId }: { claimId: string }) {
  const { data: claim, error, reload } = useApi(() => api.claims.get(claimId), [claimId]);
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!claim) return <Skeleton className="h-64 w-full" />;
  return (
    <section className="flex flex-col gap-5">
      <div>
        <h3 className="field-label mb-1.5">{CONFIDENCE_LABEL_TR[claim.knowledge_state]} iddia</h3>
        <Link href={`/claims/view?id=${encodeURIComponent(claim.id)}`} className="text-lg leading-snug text-pretty wrap-anywhere hover:underline hover:decoration-line-strong hover:underline-offset-4">
          {firstLine(claim.text, 400)}
        </Link>
      </div>
      <ConfidenceExplain claimId={claim.id} />
    </section>
  );
}

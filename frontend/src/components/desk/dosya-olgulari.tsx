"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { api } from "@/lib/api";
import { useBasis } from "@/lib/basis";
import { fileName, fmtInt, fmtScore } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import type { InvestigationWorkspace, KnowledgeState } from "@/lib/types";
import { useWide } from "@/components/desk/workbench";
import { Dolgu, ScoreBar } from "@/components/provenance/score-bar";
import { ConfidenceFilter, Puan } from "@/components/provenance/confidence";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/state";
import { cn } from "@/lib/utils";

type Iddia = InvestigationWorkspace["claims"][number] & { source_id?: string };
/** Birbirini doğrulayan iddialar tek olgudur: en güçlüsü başı çeker, ötekiler onu besler. */
type Olgu = { id: string; head: Iddia; members: Iddia[] };

/** Dosyanın olguları: solda kaynaklar, ortada olgular, sağda seçili olgunun kaydı ve (`children`)
 * hipotezler. Seçili olguyu söyleyen kaynaklar solda öne çıkar. */
export function DosyaOlgulari({ ws, belgeHipotez, children }: { ws: InvestigationWorkspace; belgeHipotez: Map<string, { hypothesis: string; against: boolean }[]>; children: React.ReactNode }) {
  const wide = useWide();
  const claimsAll = useApi(() => api.claims.list(), [ws]);
  const basis = useBasis(ws.claims);
  const [filter, setFilter] = useState<KnowledgeState | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [closed, setClosed] = useState(false);

  const olgular = useMemo<Olgu[]>(() => {
    const sourceOf = new Map((claimsAll.data ?? []).map((c) => [c.id, c.source_id]));
    const items: Iddia[] = ws.claims.map((c) => ({ ...c, source_id: sourceOf.get(c.id) }));
    const byId = new Map(items.map((c) => [c.id, c]));
    const parent = new Map(items.map((c) => [c.id, c.id]));
    const find = (x: string): string => (parent.get(x) === x ? x : find(parent.get(x)!));
    for (const c of items) for (const o of basis.get(c.id)?.corroborated_by ?? []) if (byId.has(o)) parent.set(find(o), find(c.id));
    const groups = new Map<string, Iddia[]>();
    for (const c of items) groups.set(find(c.id), [...(groups.get(find(c.id)) ?? []), c]);
    return [...groups.values()]
      .map((members) => {
        const sorted = [...members].sort((a, b) => Number(a.superseded) - Number(b.superseded) || b.confidence - a.confidence);
        return { id: sorted[0].id, head: sorted[0], members: sorted };
      })
      .sort((a, b) => b.head.confidence - a.head.confidence || a.head.headline.localeCompare(b.head.headline, "tr"));
  }, [ws, claimsAll.data, basis]);

  const counts: Partial<Record<KnowledgeState, number>> = {};
  for (const c of ws.claims) counts[c.knowledge_state] = (counts[c.knowledge_state] ?? 0) + 1;
  const shown = filter ? olgular.filter((o) => o.members.some((m) => m.knowledge_state === filter)) : olgular;
  const current = shown.find((o) => o.members.some((m) => m.id === picked)) ?? shown.find((o) => o.members.some((m) => m.is_finding)) ?? shown[0];

  const perSource = new Map<string, number>();
  for (const o of olgular) for (const m of o.members) if (m.source_id) perSource.set(m.source_id, (perSource.get(m.source_id) ?? 0) + 1);
  const feeds = new Set(current?.members.map((m) => m.source_id).filter(Boolean));
  const docs = useMemo(() => {
    if (!current) return [];
    const files = new Map(ws.evidence.map((e) => [e.id, e.file_path ? fileName(e.file_path) : e.evidence_type]));
    const out = new Map<string, { id: string; name: string; against: boolean }>();
    for (const m of current.members) {
      const b = basis.get(m.id);
      for (const id of b?.evidence_for ?? []) out.set(id, { id, name: files.get(id) ?? "Belge", against: false });
      for (const id of b?.evidence_against ?? []) out.set(id, { id, name: files.get(id) ?? "Belge", against: true });
    }
    return [...out.values()];
  }, [current, basis, ws.evidence]);

  if (!ws.claims.length) return <EmptyState title="Henüz iddia yok" description="Kapsama bir varlık ya da olay ekle; hakkındaki iddialar buraya gelir." />;
  const sources = [...ws.sources].sort((a, b) => (perSource.get(b.id) ?? 0) - (perSource.get(a.id) ?? 0) || b.reliability - a.reliability);

  return (
    <div className="grid items-start gap-3.5 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1.1fr)_minmax(0,1fr)]">
      <section id="kaynaklar" aria-label="Kaynaklar" className="panel min-w-0 scroll-mt-20 p-4 max-lg:order-last">
        <h2 className="section-title">
          Kaynaklar <span className="ml-1 font-normal text-text-tertiary tabular-nums">{ws.sources.length}</span>
        </h2>
        <Kayan birim="kaynak" className="mt-3 lg:max-h-[46rem]">
          {sources.map((s) => (
            <li key={s.id}>
              <Link
                href={`/sources/${s.id}`}
                className={cn("satir -mx-2 flex min-h-9 items-center gap-2.5 rounded-md px-2 py-1.5 leading-tight max-lg:min-h-11", feeds.has(s.id) ? "font-medium text-foreground" : "text-text-secondary")}
              >
                <span className="min-w-0 flex-1 wrap-anywhere">
                  {s.name}
                  <span className="sr-only">
                    , güvenilirlik {fmtScore(s.reliability)}, {perSource.get(s.id) ?? 0} iddia
                  </span>
                </span>
                <span aria-hidden title={`Güvenilirlik ${fmtScore(s.reliability)}`} className="w-10 shrink-0 text-right text-sm font-normal text-text-tertiary tabular-nums">
                  {fmtScore(s.reliability)}
                </span>
              </Link>
            </li>
          ))}
        </Kayan>
      </section>

      <section id="iddialar" aria-label="İddialar" className="panel min-w-0 scroll-mt-20 p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4">
          <h2 className="section-title">
            {fmtInt(olgular.length)} olgu <span className="ml-1 font-normal text-text-tertiary tabular-nums">{fmtInt(ws.claims.length)} iddia</span>
          </h2>
        </div>
        <ConfidenceFilter active={filter} counts={counts} onSelect={setFilter} className="mt-2 -ml-3" />
        <Kayan key={filter ?? "hepsi"} birim="olgu" className="-mx-2 mt-2 flex flex-col gap-0.5 lg:max-h-[46rem]">
          {(wide || all ? shown : shown.filter((o, i) => i < 8 || o === current)).map((o) => {
            const on = o === current;
            const open = on && !(closed && !wide);
            const n = new Set(o.members.map((m) => m.source_id)).size;
            return (
              <li key={o.id} className="satir-sanal">
                <button
                  type="button"
                  aria-pressed={on}
                  aria-expanded={wide ? undefined : open}
                  onClick={() => {
                    setClosed(on ? !closed : false);
                    setPicked(o.id);
                  }}
                  className={cn("flex w-full items-start gap-3.5 rounded-lg px-3 py-2.5 text-left", on ? "secili-yuzey" : "satir")}
                >
                  <span className="min-w-0 flex-1">
                    <span className={cn("block leading-snug text-pretty wrap-anywhere", on && "font-medium", o.head.superseded && "text-text-tertiary line-through")}>{o.head.headline}</span>
                    <span className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-text-tertiary">
                      {n > 1 ? `${n} kaynak söylüyor` : "tek kaynak"}
                      {o.members.some((m) => m.is_finding) && <span className="font-medium text-text-secondary">Bulgu</span>}
                    </span>
                  </span>
                  <Puan id={o.head.id} state={o.head.knowledge_state} confidence={o.head.confidence} />
                </button>
                {open && !wide && <Kayit olgu={o} docs={docs} ws={ws} basis={basis} belgeHipotez={belgeHipotez} className="mt-1 mb-3" />}
              </li>
            );
          })}
        </Kayan>
        {!wide && !all && shown.length > 8 && (
          <Button variant="outline" className="mt-3 w-full" onClick={() => setAll(true)}>
            Bütün olgular ({fmtInt(shown.length)})
          </Button>
        )}
      </section>

      <div className="flex min-w-0 flex-col gap-3.5 lg:col-span-2 xl:sticky xl:top-5 xl:col-span-1">
        {wide && current && <Kayit olgu={current} docs={docs} ws={ws} basis={basis} belgeHipotez={belgeHipotez} />}
        {children}
      </div>
    </div>
  );
}

/** Kendi içinde kayan liste. Devamı varsa alt kenarı solar ve kaç satır kaldığı yazar; düğme bir ekran
 * kaydırır. Son satıra gelince ikisi de kalkar. */
function Kayan({ birim, className, children }: { birim: string; className?: string; children: React.ReactNode }) {
  const list = useRef<HTMLUListElement>(null);
  const [kalan, setKalan] = useState(0);
  useEffect(() => {
    const ul = list.current;
    if (!ul) return;
    const say = () => {
      const bottom = ul.getBoundingClientRect().bottom;
      setKalan(ul.scrollHeight - ul.clientHeight - ul.scrollTop < 8 ? 0 : [...ul.children].filter((li) => li.getBoundingClientRect().bottom > bottom + 8).length);
    };
    const sizes = new ResizeObserver(say);
    sizes.observe(ul);
    for (const li of ul.children) sizes.observe(li);
    ul.addEventListener("scroll", say, { passive: true });
    return () => {
      sizes.disconnect();
      ul.removeEventListener("scroll", say);
    };
  }, [children]);
  return (
    <>
      <ul ref={list} className={cn("lg:overflow-y-auto lg:overscroll-contain", kalan > 0 && "lg:[mask-image:linear-gradient(#000_calc(100%-7rem),#0000001f)]", className)}>
        {children}
      </ul>
      {kalan > 0 && (
        <Button variant="outline" size="sm" className="mt-2 w-full max-lg:hidden" onClick={() => list.current?.scrollBy({ top: list.current.clientHeight * 0.8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}>
          {fmtInt(kalan)} {birim} daha <ChevronDown aria-hidden />
        </Button>
      )}
    </>
  );
}

function Kayit({
  olgu,
  docs,
  ws,
  basis,
  belgeHipotez,
  className,
}: {
  olgu: Olgu;
  docs: { id: string; name: string; against: boolean }[];
  ws: InvestigationWorkspace;
  basis: ReturnType<typeof useBasis>;
  belgeHipotez: Map<string, { hypothesis: string; against: boolean }[]>;
  className?: string;
}) {
  const names = new Map(ws.sources.map((s) => [s.id, s.name]));
  return (
    <section aria-label="Seçili olgu" className={cn("panel p-5", className)}>
      <h3 className="text-lg leading-snug font-medium text-pretty wrap-anywhere">{olgu.head.headline}</h3>
      <ul className="mt-3 flex flex-col gap-1">
        {olgu.members.map((m, i) => (
          <li key={m.id} className="flex items-center gap-3">
            <ScoreBar confidence={m.confidence} basis={basis.get(m.id)} contradicted={m.knowledge_state === "CONTRADICTED"} />
            <span className="w-9 shrink-0 font-semibold tabular-nums">{fmtScore(m.confidence)}</span>
            <Link href={`/claims/view?id=${encodeURIComponent(m.id)}`} title={m.headline} className="flex min-h-8 min-w-0 flex-1 items-center leading-snug hover:underline hover:underline-offset-3 max-lg:min-h-11">
              <span className="min-w-0 wrap-anywhere">
                {(m.source_id && names.get(m.source_id)) || "Kaynağı aç"}
                <span className="text-sm text-text-tertiary">
                  {m.superseded ? ", yerini yenisi aldı" : i > 0 ? ", doğruluyor" : ""}
                </span>
              </span>
            </Link>
            {m.is_finding && <Badge>Bulgu</Badge>}
          </li>
        ))}
      </ul>
      {docs.length > 0 ? (
        <ul className="mt-3 flex flex-col gap-1.5">
          {docs.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-x-2.5">
              <Dolgu kind={d.against ? "karsi" : "evidence"} />
              <Link href={`/evidence?id=${encodeURIComponent(d.id)}`} className="min-w-0 wrap-anywhere hover:underline hover:underline-offset-3">
                {d.name}
              </Link>
              <span className="text-sm text-text-tertiary">{d.against ? "çürütüyor" : "destekliyor"}</span>
              {(belgeHipotez.get(d.id) ?? []).map((l) => (
                <span key={l.hypothesis} className="basis-full pl-5 text-sm leading-snug text-pretty text-text-secondary">
                  “{ws.hypotheses.find((h) => h.id === l.hypothesis)?.text ?? "Bir hipotez"}” hipotezini {l.against ? "zayıflatıyor" : "destekliyor"}
                </span>
              ))}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 flex items-center gap-2.5 text-text-tertiary">
          <Dolgu kind="eksik" />
          Bağlı belge yok
        </p>
      )}
    </section>
  );
}

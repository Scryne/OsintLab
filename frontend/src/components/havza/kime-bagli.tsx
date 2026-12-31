"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { fmtInt, fmtScore, matches } from "@/lib/format";
import { entityTypeLabel } from "@/lib/labels";
import type { EntityGraphData, GraphEdge, GraphNode } from "@/lib/types";
import { Akis, type Kol } from "@/components/havza/akis";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const CAP = 9;
const hrefOf = (n: GraphNode) => (n.kind === "event" ? `/events/${n.id}` : `/entities/${n.id}`);
const typeOf = (n: GraphNode) => (n.kind === "event" ? "Olay" : entityTypeLabel(n.entity_type));
/** Kolun kalınlığı ilişkinin güveni; güveni olmayan bağ (olaya karışma) ince ve sabittir. */
const widthOf = (e: GraphEdge) => (e.kind === "relation" ? 4 + (e.confidence ?? 0.3) * 20 : 5);

type Yan = { node: GraphNode; edge: GraphEdge; key: string };

/** Kim kime bağlı: ortada tek kayıt, solda ona gelenler, sağda ondan çıkanlar. Bütün ağ yerine tek
 * odak gösterildiği için otuz kayıtta da kollar karışmaz; bir komşuya basınca odak ona geçer. */
export function KimeBagli({ data, initial, picker = true }: { data: EntityGraphData; initial?: string; picker?: boolean }) {
  const byId = useMemo(() => new Map(data.nodes.map((n) => [n.id, n])), [data]);
  const ranked = useMemo(() => [...data.nodes].sort((a, b) => b.degree - a.degree || a.label.localeCompare(b.label, "tr")), [data]);
  const [picked, setPicked] = useState<string | null>(null);
  const focus = byId.get(picked ?? initial ?? "") ?? ranked[0];
  const root = useRef<HTMLDivElement>(null);

  const [incoming, outgoing] = useMemo(() => {
    const left: Yan[] = [];
    const right: Yan[] = [];
    data.edges.forEach((edge, i) => {
      if (!focus) return;
      const other = edge.source === focus.id ? edge.target : edge.target === focus.id ? edge.source : null;
      const node = other ? byId.get(other) : undefined;
      if (!node) return;
      (edge.target === focus.id ? left : right).push({ node, edge, key: `${i}` });
    });
    const rank = (a: Yan, b: Yan) => widthOf(b.edge) - widthOf(a.edge) || a.node.label.localeCompare(b.node.label, "tr");
    return [left.sort(rank), right.sort(rank)];
  }, [data, focus, byId]);

  if (!focus) return null;
  return (
    <div className={cn("grid gap-6", picker && "lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8")}>
      {picker && <Secici nodes={ranked} active={focus.id} onPick={setPicked} />}
      {/* Odak değişince genişletilmiş yanlar da kapanır. */}
      <Sahne key={focus.id} kap={root} focus={focus} incoming={incoming} outgoing={outgoing} onPick={setPicked} />
    </div>
  );
}

function Sahne({
  kap,
  focus,
  incoming,
  outgoing,
  onPick,
}: {
  kap: React.RefObject<HTMLDivElement | null>;
  focus: GraphNode;
  incoming: Yan[];
  outgoing: Yan[];
  onPick: (id: string) => void;
}) {
  const [all, setAll] = useState(false);
  const left = all ? incoming : incoming.slice(0, CAP);
  const right = all ? outgoing : outgoing.slice(0, CAP);
  // Az kaydı olan yan dar durur, odak o yana kayar: ortada boş bir yarı kalmaz.
  const dar = (n: number, other: number) => (n === 0 ? "auto" : n <= 3 && other > 3 ? "minmax(8rem,11.5rem)" : "minmax(0,1fr)");
  const more = (list: Yan[]) => ({ gizli: all ? 0 : Math.max(0, list.length - CAP), acik: all && list.length > CAP, onMore: () => setAll((v) => !v) });
  const total = (list: Yan[]) => list.reduce((a, y) => a + widthOf(y.edge) + 3, 0);
  const stack = (list: Yan[], side: "sol" | "sag"): Kol[] => {
    let at = -total(list) / 2;
    return list.map((y) => {
      const w = widthOf(y.edge);
      const mid = at + w / 2;
      at += w + 3;
      const color = "var(--yatak)";
      const dotted = y.edge.kind === "same_as";
      return side === "sol"
        ? { from: `sol/${y.key}`, to: "odak", w, wTo: w, dyTo: mid, color, dotted }
        : { from: "odak", to: `sag/${y.key}`, w, wTo: w, dy: mid, color, dotted };
    });
  };
  return (
    <div ref={kap} className="relative min-w-0">
      <p aria-live="polite" className="sr-only">
        {focus.label}: {incoming.length} gelen, {outgoing.length} çıkan bağ
      </p>
      <div className="grid items-center gap-y-5 md:min-h-[27rem] md:grid-cols-[minmax(0,1fr)_minmax(8rem,11rem)_minmax(0,1fr)] md:gap-x-12 xl:grid-cols-(--sutun) xl:gap-x-16 min-[1400px]:gap-x-24" style={{ "--sutun": `${dar(left.length, right.length)} minmax(9rem,14rem) ${dar(right.length, left.length)}` } as React.CSSProperties}>
        <Taraf title="Ona bağlananlar" side="sol" items={left} empty="Ona bağlanan yok" onPick={onPick} {...more(incoming)} />
        <div data-kol="odak" className="secili-yuzey z-10 flex flex-col justify-center rounded-xl px-5 py-5 max-md:order-first md:min-h-(--boy)" style={{ "--boy": `${Math.max(total(left), total(right)) + 32}px` } as React.CSSProperties}>
          <span className="text-sm text-text-secondary">{typeOf(focus)}</span>
          <h3 className="mt-0.5 text-xl leading-tight font-semibold text-balance wrap-anywhere line-clamp-6" title={focus.label}>{focus.label}</h3>
          <span className="mt-1.5 text-sm text-text-secondary tabular-nums">{fmtInt(incoming.length + outgoing.length)} bağ</span>
          <Link href={hrefOf(focus)} className="link mt-3 self-start text-sm font-medium">
            Kaydı aç
          </Link>
        </div>
        <Taraf title="Bağlandıkları" side="sag" items={right} empty="Bağlandığı yok" onPick={onPick} {...more(outgoing)} />
      </div>
      <Akis kap={kap} kollar={[...stack(left, "sol"), ...stack(right, "sag")]} className="max-md:hidden" />
    </div>
  );
}

function Taraf({
  title,
  side,
  items,
  empty,
  onPick,
  gizli,
  acik,
  onMore,
}: {
  title: string;
  side: "sol" | "sag";
  items: Yan[];
  empty: string;
  onPick: (id: string) => void;
  gizli: number;
  acik: boolean;
  onMore: () => void;
}) {
  if (!items.length) return <p className={cn("text-text-tertiary md:max-w-24", side === "sol" && "md:text-right")}>{empty}</p>;
  return (
    <section aria-label={title} className="min-w-0">
      <h3 className={cn("mb-2 text-sm font-medium text-text-tertiary", side === "sol" && "md:text-right")}>{title}</h3>
      <ul className="flex flex-col gap-1">
        {items.map((y) => (
          <li key={y.key} data-kol={`${side}/${y.key}`} className="relative">
            <button
              type="button"
              onClick={() => onPick(y.node.id)}
              className={cn("flex min-h-11 w-full flex-col justify-center rounded-lg px-3 py-1.5 text-left transition-colors hover:bg-[#ffffff14]", side === "sol" && "md:items-end md:text-right")}
            >
              <span className="line-clamp-3 leading-snug font-medium wrap-anywhere">{y.node.label}</span>
              <span className={cn("flex flex-wrap gap-x-2.5 text-sm leading-snug text-text-tertiary tabular-nums", side === "sol" && "md:justify-end")}>
                <span>{y.edge.label}</span>
                {y.edge.kind === "relation" && y.edge.confidence != null && <span className="whitespace-nowrap">güven {fmtScore(y.edge.confidence)}</span>}
                {y.node.degree > 1 && <span className="whitespace-nowrap">{y.node.degree - 1} başka bağ</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {(gizli > 0 || acik) && (
        <Button size="sm" variant="outline" onClick={onMore} aria-expanded={acik} className={cn("mt-2 ml-3", side === "sol" && "md:mr-3 md:ml-auto md:flex")}>
          {acik ? "Daha az göster" : `${fmtInt(gizli)} bağ daha`}
          {acik ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}
        </Button>
      )}
    </section>
  );
}

/** Odak seçici: kayıtlar türüne göre toplanır, bağı çok olan önde. */
function Secici({ nodes, active, onPick }: { nodes: GraphNode[]; active: string; onPick: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const groups = useMemo(() => {
    const m = new Map<string, GraphNode[]>();
    for (const n of nodes) if (matches(query, n.label, typeOf(n))) m.set(typeOf(n), [...(m.get(typeOf(n)) ?? []), n]);
    return [...m].sort((a, b) => b[1].length - a[1].length);
  }, [nodes, query]);
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Kayıt ara" aria-label="Odaklanacak kaydı ara" />
      <div className="max-h-52 overflow-y-auto overscroll-contain lg:max-h-[34rem]">
        {groups.length === 0 && <p className="px-2 py-3 text-text-tertiary">Eşleşen kayıt yok.</p>}
        {groups.map(([type, list]) => (
          <section key={type} aria-label={type} className="mb-3">
            <h3 className="px-2.5 py-1 text-sm font-medium text-text-tertiary">
              {type} <span className="tabular-nums">{list.length}</span>
            </h3>
            <ul>
              {list.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    aria-pressed={n.id === active}
                    onClick={() => onPick(n.id)}
                    className={cn("flex min-h-9 w-full items-center justify-between gap-2 rounded-md px-2.5 py-1 text-left leading-snug max-lg:min-h-11", n.id === active ? "secili-yuzey font-medium" : "hover:bg-[#ffffff0d]")}
                  >
                    <span className="line-clamp-3 min-w-0 wrap-anywhere">{n.label}</span>
                    <span className="text-sm text-text-tertiary tabular-nums">{n.degree}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

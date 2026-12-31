"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import type { EntityGraphData, GraphEdge, GraphNode } from "@/lib/types";
import { CONFIDENCE_COLOR_VAR } from "@/components/provenance/confidence";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { entityTypeLabel } from "@/lib/labels";

/**
 * Graf görünümü. Bağımlılık yok: yerleşim burada, Fruchterman-Reingold ile hesaplanır.
 *
 * Yerleşim deterministiktir: başlangıç konumu düğüm kimliğinden türer, aynı graf her açılışta aynı
 * yerde durur. Tuval düğüm sayısıyla büyür, simülasyondan sonra çizilen yarıçaplara göre çakışma
 * çözülür, kalan örtüşmeyi kullanıcı sürükleyerek ayırır.
 *
 * Erişilebilirlik: düğümler odaklanabilir düğmelerdir; aynı veri sayfada liste olarak da durur.
 */

// Düğüm başına ayrılan alan. 64 düğümlük eski sabit tuval (900×620 = 558.000 px²) düğüm
// başına ~8.700 px² veriyordu ve o boyutta zaten sıkışıktı; 11.000 ölçülerek seçildi —
// altında çakışma pası çok iş yapmak zorunda kalıyor, üstünde graf gereksiz seyreliyor.
const AREA_PER_NODE = 11_000;
const DEFAULT_WIDTH = 900;
const ASPECT_WIDE = 1.9; // masaüstünde graf ilk ekrana sığar
const MIN_HEIGHT = 440;
const ASPECT_NARROW = 1 / 1.35;
const NARROW = 640;
const ITERATIONS = 300;

// Çakışma çözme: iki düğümün merkezleri arasında en az (r1 + r2 + PAD) olmalı.
const COLLISION_PAD = 14;
const COLLISION_PASSES = 24;

type Positioned = GraphNode & { x: number; y: number };

// Sağ üst köşede yakınlaştırma denetimi (dört düğme, ~150×36 px; dar kapsayıcıda viewBox biriminde
// daha geniş) grafın üstünde durur; o köşeye yerleşen düğüm denetimin altında kalıyordu (demo veride
// bir alan adı düğümü). Yerleşim o bölgeyi boş bırakır: bölgeye düşen düğüm bölgenin altına itilir.
const CONTROL_ZONE_W = 200;
const CONTROL_ZONE_H = 64;

function clampPoint(p: { x: number; y: number }, W: number, H: number): void {
  p.x = Math.min(W - 30, Math.max(30, p.x));
  p.y = Math.min(H - 24, Math.max(24, p.y));
  if (p.x > W - CONTROL_ZONE_W && p.y < CONTROL_ZONE_H) p.y = CONTROL_ZONE_H;
}

function nodeRadius(node: GraphNode): number {
  return node.kind === "event" ? 7 : 5 + Math.min(6, node.degree);
}

/** Tuval kapsayıcıdan küçük olmaz: az düğümde bir çizim birimi bir ekran pikselidir ve etiketler
 * telefonda da 12 px kalır. Dar ekranda tuval dikeydir. */
function canvasSize(count: number, container: number): { width: number; height: number } {
  const aspect = container < NARROW ? ASPECT_NARROW : ASPECT_WIDE;
  const width = Math.max(container, Math.sqrt(count * AREA_PER_NODE * aspect));
  return { width: Math.round(width), height: Math.round(Math.max(MIN_HEIGHT, width / aspect)) };
}

/** Düğüm id'sinden 0-1 arası deterministik iki sayı — rastgele başlangıcın yerine. */
function seedPosition(id: string): { x: number; y: number } {
  let h1 = 2166136261;
  let h2 = 5381;
  for (let i = 0; i < id.length; i++) {
    h1 = Math.imul(h1 ^ id.charCodeAt(i), 16777619) >>> 0;
    h2 = ((h2 << 5) + h2 + id.charCodeAt(i)) >>> 0;
  }
  return { x: (h1 % 1000) / 1000, y: (h2 % 1000) / 1000 };
}

function layout(nodes: GraphNode[], edges: GraphEdge[], W: number, H: number): Positioned[] {
  if (nodes.length === 0) return [];
  const points: Positioned[] = nodes.map((n) => {
    const seed = seedPosition(n.id);
    return { ...n, x: 40 + seed.x * (W - 80), y: 40 + seed.y * (H - 80) };
  });
  const index = new Map(points.map((p, i) => [p.id, i]));
  const links = edges
    .map((e) => ({ s: index.get(e.source), t: index.get(e.target) }))
    .filter((l): l is { s: number; t: number } => l.s !== undefined && l.t !== undefined);

  // İtme alanın tamamını doldurursa yıldız biçimli bir grafın uçları kenara yığılır; pay bırakılır.
  const k = 0.62 * Math.sqrt((W * H) / points.length);
  let temperature = W / 8;

  for (let step = 0; step < ITERATIONS; step++) {
    const dx = new Array(points.length).fill(0);
    const dy = new Array(points.length).fill(0);

    // İtme: her çift birbirini uzağa iter, yakınlaştıkça sertleşir.
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        let vx = points[i].x - points[j].x;
        let vy = points[i].y - points[j].y;
        let dist = Math.hypot(vx, vy);
        if (dist < 0.01) {
          // Üst üste düşen iki düğüm: id sırasına göre sabit bir yöne it (deterministik).
          vx = i < j ? 0.5 : -0.5;
          vy = i < j ? -0.5 : 0.5;
          dist = 0.71;
        }
        const force = (k * k) / dist;
        dx[i] += (vx / dist) * force;
        dy[i] += (vy / dist) * force;
        dx[j] -= (vx / dist) * force;
        dy[j] -= (vy / dist) * force;
      }
    }

    // Çekme: kenarla bağlı düğümler birbirine yaklaşır.
    for (const link of links) {
      const vx = points[link.s].x - points[link.t].x;
      const vy = points[link.s].y - points[link.t].y;
      const dist = Math.max(0.01, Math.hypot(vx, vy));
      const force = (dist * dist) / k;
      dx[link.s] -= (vx / dist) * force;
      dy[link.s] -= (vy / dist) * force;
      dx[link.t] += (vx / dist) * force;
      dy[link.t] += (vy / dist) * force;
    }

    for (let i = 0; i < points.length; i++) {
      // Hafif merkez çekimi: bağlantısız düğümler kenara savrulup görünmez olmasın.
      dx[i] += (W / 2 - points[i].x) * 0.03;
      dy[i] += (H / 2 - points[i].y) * 0.05;

      const disp = Math.max(0.01, Math.hypot(dx[i], dy[i]));
      const limit = Math.min(disp, temperature);
      points[i].x += (dx[i] / disp) * limit;
      points[i].y += (dy[i] / disp) * limit;
      clampPoint(points[i], W, H);
    }
    temperature *= 0.972;
  }

  // Çakışma çözme. Kuvvet simülasyonu düğümleri "yaklaşık" ayırır ama çizilen yarıçapı
  // bilmez: derecesi yüksek bir düğüm 11px, komşusu 5px yarıçapla çizilir ve merkezleri
  // 12px uzaktaysa daireler birbirinin içine girer. Bu pas tam olarak o örtüşmeyi ölçüp
  // çiftleri birbirinden iterek kapatıyor — yerleşimi bozmadan, yalnızca yerel düzeltme.
  const radii = points.map(nodeRadius);
  for (let pass = 0; pass < COLLISION_PASSES; pass++) {
    let moved = false;
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const min = radii[i] + radii[j] + COLLISION_PAD;
        let vx = points[i].x - points[j].x;
        let vy = points[i].y - points[j].y;
        let dist = Math.hypot(vx, vy);
        if (dist >= min) continue;
        if (dist < 0.01) {
          vx = i < j ? 1 : -1;
          vy = 0;
          dist = 1;
        }
        const push = (min - dist) / 2;
        const ux = (vx / dist) * push;
        const uy = (vy / dist) * push;
        points[i].x += ux;
        points[i].y += uy;
        points[j].x -= ux;
        points[j].y -= uy;
        clampPoint(points[i], W, H);
        clampPoint(points[j], W, H);
        moved = true;
      }
    }
    if (!moved) break;
  }
  return points;
}

type LabelSpot = { x: number; y: number; anchor: "start" | "end" | "middle" };
const LABEL_MAX = 26;
const labelText = (n: GraphNode) => (n.label.length > LABEL_MAX ? `${n.label.slice(0, LABEL_MAX).trimEnd()}…` : n.label);

/** Etiketleri çakışmadan yerleştirir: çok bağlı düğüm önce seçer, dört yönden boş olanı alır. Hiç yer
 * bulamayan etiket yazılmaz, düğümün üzerine gelince görünür. */
function placeLabels(nodes: Positioned[], W: number, H: number): Map<string, LabelSpot> {
  type Box = [number, number, number, number];
  const boxes: Box[] = nodes.map((n) => {
    const r = nodeRadius(n);
    return [n.x - r, n.y - r, n.x + r, n.y + r];
  });
  boxes.push([W - CONTROL_ZONE_W, 0, W, CONTROL_ZONE_H - 12]);
  const hits = (a: Box, skip: number) => boxes.some((b, i) => i !== skip && a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]);
  const spots = new Map<string, LabelSpot>();
  const order = nodes.map((n, i) => ({ n, i })).filter(({ n }) => n.degree > 0).sort((a, b) => b.n.degree - a.n.degree || a.n.id.localeCompare(b.n.id));
  for (const { n, i } of order) {
    const r = nodeRadius(n);
    const w = labelText(n).length * 6.6;
    const options: [LabelSpot, Box][] = [
      [{ x: n.x + r + 4, y: n.y + 4, anchor: "start" }, [n.x + r + 3, n.y - 8, n.x + r + 5 + w, n.y + 8]],
      [{ x: n.x - r - 4, y: n.y + 4, anchor: "end" }, [n.x - r - 5 - w, n.y - 8, n.x - r - 3, n.y + 8]],
      [{ x: n.x, y: n.y + r + 14, anchor: "middle" }, [n.x - w / 2, n.y + r + 2, n.x + w / 2, n.y + r + 18]],
      [{ x: n.x, y: n.y - r - 5, anchor: "middle" }, [n.x - w / 2, n.y - r - 18, n.x + w / 2, n.y - r - 2]],
    ];
    const free = options.find(([, b]) => b[0] > 2 && b[2] < W - 2 && b[1] > 2 && b[3] < H - 2 && !hits(b, i));
    if (!free) continue;
    spots.set(n.id, free[0]);
    boxes.push(free[1]);
  }
  return spots;
}

const EDGE_STYLE: Record<GraphEdge["kind"], { stroke: string; dash?: string }> = {
  // İlişki türü kullanıcının kurduğu bağ — en belirgin çizgi.
  relation: { stroke: "var(--yatak)" },
  // Olaya karışma otomatik türetilebilen bir bağ; daha soluk.
  involved_in: { stroke: "var(--line-strong)" },
  // Aynılık bir ilişki DEĞİL; kesik çizgi bunu görsel olarak da ayırıyor.
  same_as: { stroke: "var(--text-tertiary)", dash: "4 4" },
};

/** Hafif kavisli kol: iki kaydın arası düz çizgi değil akış olarak okunur, üst üste binen kollar ayrışır. */
function bend(a: { x: number; y: number }, b: { x: number; y: number }): string {
  const mx = (a.x + b.x) / 2 - (b.y - a.y) * 0.1;
  const my = (a.y + b.y) / 2 + (b.x - a.x) * 0.1;
  return `M${a.x} ${a.y} Q${mx} ${my} ${b.x} ${b.y}`;
}

// Bir işaretçi hareketinin "sürükleme" sayılması için gereken en az mesafe (ekran pikseli).
const DRAG_THRESHOLD_PX = 4;
const ZOOM_MIN = 0.4;
const ZOOM_MAX = 3;
const ZOOM_STEP = 1.25;

export function ForceGraph({
  data,
  onSelect,
}: {
  data: EntityGraphData;
  onSelect?: (node: GraphNode) => void;
}) {
  const [hovered, setHovered] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // Genişlik 40 px'lik adımlarla izlenir: pencere sürüklenirken yerleşim her pikselde yeniden kurulmasın.
  const [container, setContainer] = useState(DEFAULT_WIDTH);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const observer = new ResizeObserver(([entry]) => setContainer(Math.max(280, Math.floor(entry.contentRect.width / 40) * 40)));
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  const { width: W, height: H } = useMemo(() => canvasSize(data.nodes.length, container), [data.nodes.length, container]);
  const computed = useMemo(() => layout(data.nodes, data.edges, W, H), [data, W, H]);

  // Sürüklenmiş düğümlerin konumu. Hesaplanan yerleşimin ÜSTÜNE biniyor, onu değiştirmiyor:
  // "Yerleşimi sıfırla" bu haritayı boşaltmak demek, yeniden hesap değil.
  const [pinned, setPinned] = useState<Record<string, { x: number; y: number }>>({});
  // Graf verisi değiştiğinde taşımalar geçersizdir (düğümler artık başka yerde). Sıfırlama
  // effect'te DEĞİL render sırasında yapılıyor — React'ın belgelenmiş "adjusting state during
  // render" kalıbı; effect olsaydı bir render boyunca eski taşımalar yeni yerleşime uygulanmış
  // olurdu (aynı gerekçe /evidence sayfasında da var).

  const [layoutRef, setLayoutRef] = useState(computed);
  if (layoutRef !== computed) {
    setLayoutRef(computed);
    setPinned({});
  }

  const positions = useMemo(
    () => computed.map((p) => (pinned[p.id] ? { ...p, ...pinned[p.id] } : p)),
    [computed, pinned]
  );
  const labels = useMemo(() => placeLabels(positions, W, H), [positions, W, H]);
  const byId = useMemo(() => new Map(positions.map((p) => [p.id, p])), [positions]);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  // Sürükleme durumu ref'te: her pointermove'da state güncellemek 78 düğümlük bir SVG'de
  // gereksiz render zinciri kurardı. Yalnızca taşınan düğümün konumu state'e yazılıyor.
  const suppressClick = useRef(false);
  const drag = useRef<
    | { kind: "node"; id: string; dx: number; dy: number; startX: number; startY: number; moved: boolean }
    | { kind: "pan"; startX: number; startY: number; panX: number; panY: number }
    | null
  >(null);

  /** Ekran koordinatını SVG kullanıcı koordinatına çevirir (zoom/pan hesaba katılarak). */
  const toSvg = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    // viewBox her zaman 0 0 W H; SVG genişliği rect.width. Ölçek ikisinin oranı.
    const scale = W / rect.width;
    return { x: (clientX - rect.left) * scale, y: (clientY - rect.top) * scale };
  }, [W]);

  const worldFromEvent = useCallback(
    (clientX: number, clientY: number) => {
      const p = toSvg(clientX, clientY);
      return { x: (p.x - pan.x) / zoom, y: (p.y - pan.y) / zoom };
    },
    [toSvg, pan, zoom]
  );

  function startNodeDrag(e: React.PointerEvent, node: Positioned) {
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    const w = worldFromEvent(e.clientX, e.clientY);
    drag.current = {
      kind: "node", id: node.id, dx: node.x - w.x, dy: node.y - w.y,
      startX: e.clientX, startY: e.clientY, moved: false,
    };
  }

  function startPan(e: React.PointerEvent) {
    const p = toSvg(e.clientX, e.clientY);
    drag.current = { kind: "pan", startX: p.x, startY: p.y, panX: pan.x, panY: pan.y };
  }

  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    if (d.kind === "node") {
      // Sürükleme eşiği: tıklama sırasında farenin 1 px kayması düğümü SABİTLİYORDU ve
      // sabitlenmiş düğüme bir daha tıklanamıyordu (onClick sabitlemeye bakıyordu).
      if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < DRAG_THRESHOLD_PX) return;
      d.moved = true;
      const w = worldFromEvent(e.clientX, e.clientY);
      setPinned((prev) => ({ ...prev, [d.id]: { x: w.x + d.dx, y: w.y + d.dy } }));
    } else {
      const p = toSvg(e.clientX, e.clientY);
      setPan({ x: d.panX + (p.x - d.startX), y: d.panY + (p.y - d.startY) });
    }
  }

  function endDrag() {
    const d = drag.current;
    // Gerçekten sürüklendiyse ardından gelen click "seç" sayılmamalı.
    suppressClick.current = d?.kind === "node" && d.moved;
    drag.current = null;
  }

  const neighbours = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const edge of data.edges) {
      if (!map.has(edge.source)) map.set(edge.source, new Set());
      if (!map.has(edge.target)) map.set(edge.target, new Set());
      map.get(edge.source)!.add(edge.target);
      map.get(edge.target)!.add(edge.source);
    }
    return map;
  }, [data.edges]);

  function dimmed(id: string) {
    if (!hovered) return false;
    return hovered !== id && !neighbours.get(hovered)?.has(id);
  }

  /** Görünen alanın ortası yerinde kalır; aksi halde çizim sol üst köşeye doğru kayar. */
  function zoomBy(factor: number) {
    const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, zoom * factor));
    const k = next / zoom;
    setZoom(next);
    setPan({ x: W / 2 - (W / 2 - pan.x) * k, y: H / 2 - (H / 2 - pan.y) * k });
  }

  function resetView() {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setPinned({});
  }

  const pinnedCount = Object.keys(pinned).length;

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full touch-none rounded-2xl bg-well shadow-[inset_0_2px_10px_#00000047]"
        // `img` değil `group`: img rolü alt öğeleri sunumsal yapar ve odaklanabilir düğüm
        // düğmeleri ekran okuyucuya hiç ulaşmıyordu.
        role="group"
        aria-label={`Graf: ${data.nodes.length} kayıt, ${data.edges.length} bağ`}
        onPointerDown={startPan}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerLeave={endDrag}
      >
        <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
          <g>
            {data.edges.map((edge, i) => {
              const s = byId.get(edge.source);
              const t = byId.get(edge.target);
              if (!s || !t) return null;
              const style = EDGE_STYLE[edge.kind];
              const faded = hovered ? hovered !== edge.source && hovered !== edge.target : false;
              return (
                <g key={`${edge.source}-${edge.target}-${edge.kind}-${i}`} opacity={faded ? 0.15 : 1}>
                  {/* Kol kalınlığı ilişkiye duyulan güvendir; "Kim kime bağlı" görünümüyle aynı kural. */}
                  <path
                    d={bend(s, t)}
                    fill="none"
                    stroke={style.stroke}
                    strokeOpacity={edge.kind === "relation" ? 0.75 : 1}
                    strokeWidth={edge.kind === "relation" ? 1.5 + (edge.confidence ?? 0.2) * 7 : 1.25}
                    strokeLinecap="round"
                    strokeDasharray={style.dash}
                  />
                  {/* Kenar etiketi yalnızca kullanıcının kurduğu ilişkilerde ve yalnızca fare
                      üzerindeyken: hepsini birden yazmak çizimi okunmaz yapıyor. */}
                  {edge.kind === "relation" && (hovered === edge.source || hovered === edge.target) && (
                    <text
                      x={(s.x + t.x) / 2}
                      y={(s.y + t.y) / 2 - 4}
                      textAnchor="middle"
                      className="fill-text-secondary text-xs"
                    >
                      {edge.label}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
          <g>
            {positions.map((node) => {
              const radius = nodeRadius(node);
              const spot = labels.get(node.id);
              const at: LabelSpot = spot ?? (node.x > W * 0.7 ? { x: node.x - radius - 4, y: node.y + 4, anchor: "end" } : { x: node.x + radius + 4, y: node.y + 4, anchor: "start" });
              const color =
                node.kind === "event"
                  ? CONFIDENCE_COLOR_VAR[node.knowledge_state ?? "OBSERVED"]
                  : node.degree > 0
                    ? "var(--foreground)"
                    : "var(--text-tertiary)";
              return (
                <g
                  key={node.id}
                  opacity={dimmed(node.id) ? 0.2 : 1}
                  tabIndex={0}
                  role="button"
                  aria-label={`${node.label}, ${node.kind === "event" ? "olay" : entityTypeLabel(node.entity_type)}, ${node.degree} bağ`}
                  onMouseEnter={() => setHovered(node.id)}
                  onMouseLeave={() => setHovered(null)}
                  onFocus={() => setHovered(node.id)}
                  onBlur={() => setHovered(null)}
                  onPointerDown={(e) => startNodeDrag(e, node)}
                  // Sürükleme bittiğinde tıklama sayılmamalı: eşikten fazla taşındıysa
                  // kullanıcı taşımak istemiştir, gezinmek değil.
                  onClick={() => {
                    if (suppressClick.current) {
                      suppressClick.current = false;
                      return;
                    }
                    onSelect?.(node);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      onSelect?.(node);
                    }
                  }}
                  className="cursor-grab outline-none active:cursor-grabbing focus-visible:[&>circle]:stroke-ring focus-visible:[&>circle]:stroke-2 focus-visible:[&>rect]:stroke-ring focus-visible:[&>rect]:stroke-2"
                >
                  <title>{node.label}</title>
                  {node.kind === "event" ? (
                    // Olaylar kare, entity'ler daire: renk körü bir kullanıcı için de ayrım kalsın.
                    <rect
                      x={node.x - radius}
                      y={node.y - radius}
                      width={radius * 2}
                      height={radius * 2}
                      rx={2}
                      fill={color}
                      stroke={pinned[node.id] ? "var(--foreground)" : "var(--background)"}
                      strokeWidth={pinned[node.id] ? 2 : 1}
                    />
                  ) : (
                    <circle
                      cx={node.x}
                      cy={node.y}
                      r={radius}
                      fill={color}
                      stroke={pinned[node.id] ? "var(--foreground)" : "var(--background)"}
                      strokeWidth={pinned[node.id] ? 2 : 1}
                    />
                  )}
                  {(spot || hovered === node.id) && (
                    <text
                      x={at.x}
                      y={at.y}
                      textAnchor={at.anchor}
                      paintOrder="stroke"
                      stroke="var(--well)"
                      strokeWidth={4}
                      strokeLinejoin="round"
                      className={cn("pointer-events-none text-xs", hovered === node.id ? "fill-foreground font-medium" : "fill-text-secondary")}
                    >
                      {hovered === node.id ? node.label : labelText(node)}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </g>
      </svg>

      <div className="absolute top-2 right-2 flex items-center rounded-lg bg-surface-raised p-0.5 shadow-[0_4px_14px_#0000004d,inset_0_1px_0_#ffffff1f]">
        <Button size="icon-sm" variant="ghost" onClick={() => zoomBy(1 / ZOOM_STEP)} disabled={zoom <= ZOOM_MIN} aria-label="Uzaklaştır">
          <Minus aria-hidden />
        </Button>
        <span className="min-w-11 text-center text-sm text-text-secondary tabular-nums">%{Math.round(zoom * 100)}</span>
        <Button size="icon-sm" variant="ghost" onClick={() => zoomBy(ZOOM_STEP)} disabled={zoom >= ZOOM_MAX} aria-label="Yakınlaştır">
          <Plus aria-hidden />
        </Button>
        <Button size="icon-sm" variant="ghost" onClick={resetView} aria-label="Görünümü ve taşınan kayıtları sıfırla" title="Sıfırla">
          <RotateCcw aria-hidden />
        </Button>
      </div>

      <p className="mt-2 text-sm text-text-tertiary">
        Kaydı sürükleyip ayırabilir, boş alanı sürükleyip çizimi kaydırabilirsin. Bir kayda tıklamak sayfasını açar.
        {pinnedCount > 0 && ` ${pinnedCount} kayıt taşındı.`}
      </p>
    </div>
  );
}

"use client";

import { useEffect, useId, useState } from "react";

/** Bir kol: `from` öğesinin sağ kenarından `to` öğesinin sol kenarına akar. Kalınlık öğenin boyundan
 * gelir (savak parçası), `w` verilirse ondan. Noktalı kol sistemin önerisi, dolu kol var olan bağdır. */
export type Kol = {
  from: string;
  to: string;
  color: string;
  /** Kolun başındaki ve sonundaki kalınlık (px); verilmeyen uç öğenin boyunu alır. */
  w?: number;
  wTo?: number;
  /** Aynı uçtan çıkan kolların dikey kayması (px, öğenin ortasına göre). */
  dy?: number;
  dyTo?: number;
  dotted?: boolean;
  faded?: boolean;
  /** İki ucu da sol kenarda olan kemer: aynı sütundaki iki öğeyi bağlar. */
  arc?: boolean;
  /** Başlangıç rengi farklıysa kol iki renk arasında akar. */
  colorFrom?: string;
};

type Shape = { d: string; kol: Kol; key: string; line: boolean; x1: number; x2: number };

/** Kolları çizen katman. `kap` konumlandırılmış kapsayıcıdır; uçlar içindeki `data-kol` öğeleridir.
 * Kayan bir listenin (`data-kol-kap`) dışına çıkan uç listenin kenarında durur, kol koparak kaybolmaz. */
export function Akis({ kap, kollar, className }: { kap: React.RefObject<HTMLElement | null>; kollar: Kol[]; className?: string }) {
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const uid = useId();
  const key = JSON.stringify(kollar);

  useEffect(() => {
    const root = kap.current;
    if (!root) return;
    const kols = JSON.parse(key) as Kol[];
    const measure = () => {
    const r = root.getBoundingClientRect();
    const seen = new Map<string, DOMRect | null>();
    const rectOf = (id: string) => {
      if (seen.has(id)) return seen.get(id)!;
      const el = root.querySelector<HTMLElement>(`[data-kol="${CSS.escape(id)}"]`);
      let b = el?.getBoundingClientRect() ?? null;
      if (b && b.width === 0) b = null;
      const scroller = el?.closest<HTMLElement>("[data-kol-kap]");
      if (b && scroller) {
        const s = scroller.getBoundingClientRect();
        const top = Math.min(Math.max(b.top, s.top), s.bottom - 6);
        const bottom = Math.max(Math.min(b.bottom, s.bottom), top + 6);
        b = new DOMRect(b.left, top, b.width, bottom - top);
      }
      seen.set(id, b);
      return b;
    };
    const out: Shape[] = [];
    kols.forEach((k, i) => {
      const a = rectOf(k.from);
      const b = rectOf(k.to);
      if (!a || !b) return;
      const w1 = k.dotted ? 2 : Math.max(2, Math.min(k.w ?? a.height, a.height));
      const w2 = k.dotted ? 2 : Math.max(2, Math.min(k.wTo ?? b.height, b.height));
      const y1 = a.top - r.top + a.height / 2 + (k.dy ?? 0) - w1 / 2;
      const y2 = b.top - r.top + b.height / 2 + (k.dyTo ?? 0) - w2 / 2;
      const x2 = b.left - r.left;
      if (k.arc) {
        const x1 = a.left - r.left;
        const bow = Math.min(56, 18 + Math.abs(y2 - y1) * 0.12);
        out.push({ key: `${i}`, kol: k, line: true, x1, x2, d: `M${x1} ${y1 + w1 / 2} C${x1 - bow} ${y1 + w1 / 2} ${x2 - bow} ${y2 + w2 / 2} ${x2} ${y2 + w2 / 2}` });
        return;
      }
      const x1 = a.right - r.left;
      if (x2 - x1 < 4) return;
      const m = (x1 + x2) / 2;
      const f = (n: number) => n.toFixed(1);
      out.push({
        key: `${i}`,
        kol: k,
        x1,
        x2,
        line: Boolean(k.dotted),
        d: k.dotted
          ? `M${f(x1)} ${f(y1 + 1)} C${f(m)} ${f(y1 + 1)} ${f(m)} ${f(y2 + 1)} ${f(x2)} ${f(y2 + 1)}`
          : `M${f(x1)} ${f(y1)} C${f(m)} ${f(y1)} ${f(m)} ${f(y2)} ${f(x2)} ${f(y2)} V${f(y2 + w2)} C${f(m)} ${f(y2 + w2)} ${f(m)} ${f(y1 + w1)} ${f(x1)} ${f(y1 + w1)}Z`,
      });
    });
    setShapes(out);
    setBox({ w: r.width, h: r.height });
    };
    let frame = 0;
    const queue = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const sizes = new ResizeObserver(queue);
    // Uç, kapsayıcı büyümeden de yer değiştirir (yazı tipi ya da veri geç gelince): kapsayıcıyla birlikte
    // uçlar ve onları iten kardeşleri de izlenir.
    const watch = () => {
      sizes.observe(root);
      root.querySelectorAll("[data-kol]").forEach((el) => {
        sizes.observe(el);
        for (const s of el.parentElement?.children ?? []) sizes.observe(s);
      });
    };
    watch();
    queue();
    // Liste satırı eklenince kapsayıcının boyu değişmeyebilir (kayan bölme); içerik de izlenir.
    const nodes = new MutationObserver(() => {
      watch();
      queue();
    });
    nodes.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-kol", "hidden"] });
    window.addEventListener("scroll", queue, { capture: true, passive: true });
    document.fonts?.addEventListener("loadingdone", queue);
    window.addEventListener("load", queue);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      nodes.disconnect();
      window.removeEventListener("scroll", queue, { capture: true });
      document.fonts?.removeEventListener("loadingdone", queue);
      window.removeEventListener("load", queue);
    };
  }, [kap, key]);

  return (
    <svg aria-hidden width={box.w} height={box.h} className={`pointer-events-none absolute inset-0 overflow-visible ${className ?? ""}`}>
      <defs>
        {shapes.map((s) =>
          s.kol.colorFrom ? (
            <linearGradient key={s.key} id={`${uid}-${s.key}`} gradientUnits="userSpaceOnUse" x1={s.x1} x2={s.x2}>
              <stop offset="0" stopColor={s.kol.colorFrom} />
              <stop offset="1" stopColor={s.kol.color} />
            </linearGradient>
          ) : null
        )}
      </defs>
      {shapes.map((s) => {
        const paint = s.kol.colorFrom ? `url(#${uid}-${s.key})` : s.kol.color;
        return s.line ? (
          <path
            key={s.key}
            d={s.d}
            fill="none"
            stroke={paint}
            strokeWidth={s.kol.w ?? (s.kol.dotted ? 2.5 : 5)}
            strokeLinecap="round"
            strokeDasharray={s.kol.dotted ? `0.1 ${(s.kol.w ?? 2.5) * 1.9 + 2}` : undefined}
            opacity={s.kol.faded ? 0.22 : 1}
          />
        ) : (
          <path key={s.key} d={s.d} fill={paint} opacity={s.kol.faded ? 0.5 : 0.92} />
        );
      })}
    </svg>
  );
}

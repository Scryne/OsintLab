"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Akis } from "@/components/havza/akis";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

const WIDE = "(min-width: 1024px)";

export function useWide(): boolean {
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return wide;
}

const YATAK = [{ from: "secili", to: "kayit", color: "var(--panel-ust)", colorFrom: "var(--karar)", w: 40, wTo: 72 }];

/** Tezgâh: solda sıralı liste, sağda seçili kaydın kendisi; seçili satır bir kolla kayda akar. İki bölme
 * ayrı kayar. 1024 px altında liste sayfayla kayar, kayıt üstüne açılır. */
export function Workbench({
  header,
  toolbar,
  list,
  detail,
  detailTitle,
  open,
  onClose,
  listLabel,
  serbest = false,
}: {
  header: React.ReactNode;
  toolbar?: React.ReactNode;
  list: React.ReactNode;
  detail: React.ReactNode;
  detailTitle: string;
  /** Dar ekranda kaydın açık olup olmadığı. */
  open: boolean;
  onClose: () => void;
  listLabel: string;
  /** Ayrıntı kendi yüzeyini kurar (`data-kol="kayit"` onda): kaydın yanında ikinci bir sütun varsa. */
  serbest?: boolean;
}) {
  const wide = useWide();
  const pane = useRef<HTMLElement>(null);
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    pane.current?.scrollTo({ top: 0 });
  }, [detailTitle]);

  return (
    <div className="flex flex-col lg:h-[calc(100dvh-4rem)]">
      <div className="shrink-0 px-4 pt-5 pb-5 md:px-8">{header}</div>
      <div ref={body} className={cn("relative flex min-h-0 flex-1 flex-col lg:grid lg:gap-x-12 lg:pr-8 lg:pb-6", serbest ? "lg:grid-cols-[minmax(21rem,2fr)_minmax(0,3fr)] xl:grid-cols-[minmax(22rem,1fr)_minmax(0,2.3fr)]" : "lg:grid-cols-[minmax(23rem,5fr)_minmax(0,6fr)]")}>
        <div className="flex min-h-0 min-w-0 flex-col">
          {toolbar && <div className="shrink-0 pb-2 max-lg:sticky max-lg:top-14 max-lg:z-20 max-lg:bg-background max-lg:shadow-[0_12px_16px_-12px_#0009]">{toolbar}</div>}
          <div data-kol-kap role="region" aria-label={listLabel} className="min-h-0 flex-1 lg:overflow-y-auto lg:overscroll-contain">
            {list}
          </div>
        </div>
        {wide ? (
          <section ref={pane} data-kol={serbest ? undefined : "kayit"} aria-label={detailTitle} className={cn("relative min-h-0 min-w-0", !serbest && "panel overflow-y-auto overscroll-contain")}>
            {detail}
          </section>
        ) : (
          <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
            <DialogContent className="top-0 left-0 block h-dvh max-h-dvh w-full max-w-full translate-x-0 translate-y-0 rounded-none border-0 bg-surface p-0 pb-[env(safe-area-inset-bottom)] sm:max-w-full">
              <DialogTitle className="sr-only">{detailTitle}</DialogTitle>
              {detail}
            </DialogContent>
          </Dialog>
        )}
        {wide && <Akis kap={body} kollar={YATAK} />}
      </div>
    </div>
  );
}

/** Ayrıntı bölmesinin iç düzeni: gövde kayar, eylem çubuğu altta sabit kalır. */
export function DetailPane({ children, actions }: { children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      <div className="flex flex-1 flex-col gap-7 px-4 py-6 md:px-8">{children}</div>
      {actions && (
        <div className="sticky bottom-0 z-20 flex flex-wrap items-center gap-2 rounded-b-2xl bg-[#164650] px-4 py-3.5 shadow-[0_-14px_20px_-14px_#0008] max-lg:pb-[max(0.875rem,env(safe-area-inset-bottom))] md:px-8">{actions}</div>
      )}
    </div>
  );
}

/** Tezgâh listesi satırı. Seçili satır krem yüzeydir ve kaydına akan kolun başıdır. İçindeki soluk
 * tonlar krem üstünde koyuya döner (`secili-yuzey`). */
export function ListRow({
  active,
  onOpen,
  lead,
  children,
  label,
  id,
}: {
  active: boolean;
  onOpen: () => void;
  lead?: React.ReactNode;
  children: React.ReactNode;
  label: string;
  id: string;
}) {
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: "nearest" });
  }, [active]);
  return (
    <li
      ref={ref}
      className={cn(
        "satir-sanal relative mx-2 flex items-start gap-3 rounded-lg px-3 md:mx-5 lg:mr-0",
        active ? "secili-yuzey" : "hover:bg-[#ffffff0d]"
      )}
      data-kol={active ? "secili" : undefined}
    >
      {lead && <div className="relative z-10 pt-3.5">{lead}</div>}
      <button type="button" id={id} aria-current={active ? "true" : undefined} aria-label={label} onClick={onOpen} className="min-w-0 flex-1 py-3 text-left focus-visible:-outline-offset-2">
        {children}
      </button>
    </li>
  );
}

/** Karar listelerinin klavyesi: `j`/`k` ya da oklar gezer, diğer harfler `keys`'ten. Yazı alanında,
 * diyalog açıkken ve Ctrl/Alt/⌘ ile birlikte çalışmaz. */
export function useListKeys({
  count,
  index,
  setIndex,
  keys = {},
}: {
  count: number;
  index: number;
  setIndex: (i: number) => void;
  keys?: Record<string, () => void>;
}) {
  const latest = useRef({ count, index, setIndex, keys });
  useEffect(() => {
    latest.current = { count, index, setIndex, keys };
  });
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t?.closest("input:not([type=checkbox]), textarea, select, [contenteditable=true], [role=listbox], [role=combobox], [role=tab], [role=tablist]")) return;
      if (document.querySelector('[role="dialog"][data-open]')) return;
      const { count, index, setIndex, keys } = latest.current;
      if (e.key === "j" || e.key === "ArrowDown") {
        if (!count) return;
        e.preventDefault();
        setIndex(Math.min(count - 1, index + 1));
      } else if (e.key === "k" || e.key === "ArrowUp") {
        if (!count) return;
        e.preventDefault();
        setIndex(Math.max(0, index - 1));
      } else if (keys[e.key]) {
        e.preventDefault();
        keys[e.key]();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/** Toplu seçim şeridi. */
export function SelectionBar({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex min-h-12 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 md:px-8 lg:pr-1", className)}>{children}</div>;
}

/** Seçimi görünen satırlarla sınırlar: ekranda olmayan kayıt seçili sayılmaz. */
export function useSelection(visible: string[]) {
  const [raw, setRaw] = useState<string[]>([]);
  const set = new Set(visible);
  const selected = raw.filter((id) => set.has(id));
  return {
    selected,
    has: (id: string) => selected.includes(id),
    toggle: (id: string, on?: boolean) =>
      setRaw((prev) => ((on ?? !prev.includes(id)) ? [...new Set([...prev, id])] : prev.filter((v) => v !== id))),
    setAll: (on: boolean) => setRaw(on ? visible : []),
    clear: () => setRaw([]),
    all: visible.length > 0 && selected.length === visible.length,
    some: selected.length > 0,
  };
}

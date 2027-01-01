"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Crosshair, CornerDownLeft, Loader2, Search } from "lucide-react";
import { api } from "@/lib/api";
import { selectorHref, type SearchResult } from "@/lib/types-pivot";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { Kbd } from "@/components/ui/kbd";
import { errText, matches } from "@/lib/format";
import { entityTypeLabel } from "@/lib/labels";
import { STATIONS } from "@/lib/nav";
import { cn } from "@/lib/utils";

const scrollToActive = (el: HTMLElement | null) => el?.scrollIntoView({ block: "nearest" });

type Row = { key: string; href: string; title: string; subtitle?: string | null; group: string; action?: () => Promise<void> };

/** Palet başka bir yerden (menüdeki arama düğmesi) bu olayla açılır. */
const OPEN_EVENT = "osintlab:palet";
export const openPalette = () => window.dispatchEvent(new Event(OPEN_EVENT));

const PAGE_ROWS: Row[] = STATIONS.flatMap((s) =>
  s.pages.map((p) => ({ key: `page:${p.href}`, href: p.href, title: p.label, subtitle: null, group: "Sayfalar" }))
);

/** Sunucu metni bitişik arar. Birden çok kelime yazılınca varlık ve olay adları kelime sırasına
 * bakılmadan da eşleştirilir ("kesinti karaburç"). */
async function find(value: string): Promise<SearchResult> {
  if (!/\s/.test(value)) return api.search(value);
  const [found, entities, events] = await Promise.all([api.search(value), api.entities.list(), api.events.list()]);
  const extra = [
    { key: "entities", label: "Varlıklar", items: entities.filter((e) => matches(value, e.name, ...e.aliases)).map((e) => ({ id: e.id, title: e.name, subtitle: entityTypeLabel(e.entity_type), href: `/entities/${e.id}` })) },
    { key: "events", label: "Olaylar", items: events.filter((e) => matches(value, e.title)).map((e) => ({ id: e.id, title: e.title, subtitle: e.event_type, href: `/events/${e.id}` })) },
  ];
  const groups = [...found.groups];
  for (const x of extra.reverse()) {
    const at = groups.findIndex((g) => g.key === x.key);
    const seen = new Set(at < 0 ? [] : groups[at].items.map((i) => i.id));
    const more = x.items.filter((i) => !seen.has(i.id));
    if (!more.length) continue;
    const items = [...(at < 0 ? [] : groups[at].items), ...more].slice(0, 8);
    const group = { key: x.key, label: x.label, items, total: items.length };
    if (at < 0) groups.unshift(group);
    else groups[at] = group;
  }
  return { ...found, groups };
}

/** Komut paleti (Ctrl+K, ⌘K ya da /).
 *
 * Yapıştırılan değer bir seçiciyse türü tanınır ve ilk satır çapraz sorgudur; değilse kayıtlarda ve
 * sayfa adlarında aranır. ↑ ↓ gezer, Enter açar, Esc kapatır. */
export function CommandPalette() {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState<{ q: string; data: SearchResult } | null>(null);
  const result = answer?.data ?? null;
  // Yazılan değişti ama yanıtı gelmedi: eski listeyle hiçbir yere gidilmez.
  const fresh = !q.trim() || answer?.q === q.trim();
  const enterQueued = useRef(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  // Diyalog odağı bir kare geç verir; Ctrl K'dan hemen sonra yazılan harfler o arada kayboluyordu.
  const focusNow = useCallback((node: HTMLInputElement | null) => {
    inputRef.current = node;
    node?.focus();
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setOpen(true);
      }
    }
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  useEffect(() => {
    const value = q.trim();
    if (!open || !value) {
      const t = setTimeout(() => setAnswer(null), 0);
      return () => clearTimeout(t);
    }
    let alive = true;
    const t = setTimeout(() => {
      setLoading(true);
      find(value)
        .then((r) => {
          if (alive) {
            setAnswer({ q: value, data: r });
            setFailed(null);
            setActive(0);
          }
        })
        .catch((err) => {
          if (!alive) return;
          setAnswer(null);
          enterQueued.current = false;
          setFailed(errText(err, "Arama tamamlanamadı."));
        })
        .finally(() => alive && setLoading(false));
    }, 180);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q, open]);

  const rows: Row[] = useMemo(() => {
    const out: Row[] = [];
    const det = result?.detected;
    if (det) {
      out.push({
        key: `pivot:${det.id}`,
        href: selectorHref(det.id),
        title: det.value,
        subtitle: `${det.label}, ${det.exists ? "kayıtta var" : "kayıtta yok, ekleyip açar"}`,
        group: "Çapraz sorgula",
        action: det.exists
          ? undefined
          : async () => {
              await api.selectors.create(q.trim());
            },
      });
    }
    for (const g of result?.groups ?? []) {
      for (const item of g.items) {
        out.push({ key: `${g.key}:${item.id}`, href: item.href, title: item.title, subtitle: item.subtitle, group: g.label });
      }
    }
    // Sayfa adları sunucuya sorulmaz; arama boşken gezinti listesi olarak dururlar.
    out.push(...PAGE_ROWS.filter((r) => matches(q, r.title)));
    return out;
  }, [result, q]);

  const go = useCallback(
    async (row: Row | undefined) => {
      if (!row) return;
      try {
        if (row.action) await row.action();
        setOpen(false);
        setQ("");
        router.push(row.href);
      } catch (err) {
        toast(errText(err, "Kayıt açılamadı."), "error");
      }
    },
    [router, toast]
  );

  // Yanıttan önce basılan Enter, yanıt gelince ilk satırı açar.
  useEffect(() => {
    if (!fresh || !enterQueued.current) return;
    enterQueued.current = false;
    const t = setTimeout(() => go(rows[0]), 0);
    return () => clearTimeout(t);
  }, [fresh, rows, go]);

  function onInputKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => Math.min(rows.length - 1, a + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => Math.max(0, a - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (fresh) go(rows[active]);
      else enterQueued.current = true;
    }
  }

  let lastGroup = "";
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent showCloseButton={false} className="top-[12%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl" initialFocus={inputRef}>
        <DialogTitle className="sr-only">Ara ya da çapraz sorgula</DialogTitle>
        <div className="flex items-center gap-2 border-b border-line px-4">
          {loading ? <Loader2 aria-hidden className="h-4 w-4 animate-spin text-text-tertiary" /> : <Search aria-hidden className="h-4 w-4 text-text-tertiary" />}
          <input
            ref={focusNow}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
              enterQueued.current = false;
            }}
            role="combobox"
            aria-expanded={rows.length > 0}
            aria-autocomplete="list"
            onKeyDown={onInputKey}
            placeholder="Varlık, olay, iddia ara ya da IP, CVE yapıştır"
            aria-label="Ara ya da çapraz sorgula"
            aria-controls="palette-results"
            aria-activedescendant={rows[active] ? `palette-${active}` : undefined}
            className="h-12 w-full bg-transparent text-lg text-foreground outline-none placeholder:text-text-tertiary"
            autoComplete="off"
            spellCheck={false}
          />
          <Kbd>Esc</Kbd>
        </div>
        <ul id="palette-results" role="listbox" className="max-h-[55vh] overflow-y-auto p-1.5">
          {failed && q.trim() && (
            <li role="presentation" className="px-2.5 py-3 text-priority-critical-text">
              {failed}
            </li>
          )}
          {q.trim() && !loading && !failed && rows.length === 0 && result && (
            <li role="presentation" className="px-2.5 py-6 text-text-secondary">
              “{q.trim()}” için kayıt yok, seçici olarak da tanınmadı.
            </li>
          )}
          {rows.map((row, i) => {
            const header = row.group !== lastGroup ? row.group : null;
            lastGroup = row.group;
            return (
              <li key={row.key} role="presentation">
                {header && <div className="field-label px-2.5 pt-3 pb-1.5">{header}</div>}
                <button
                  id={`palette-${i}`}
                  type="button"
                  tabIndex={-1}
                  ref={i === active ? scrollToActive : undefined}
                  role="option"
                  aria-selected={i === active}
                  onMouseMove={() => setActive(i)}
                  onClick={() => go(row)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left",
                    i === active && "bg-line"
                  )}
                >
                  {row.group === "Çapraz sorgula" ? (
                    <Crosshair aria-hidden className="h-4 w-4 shrink-0 text-foreground" />
                  ) : (
                    <ArrowRight aria-hidden className="h-3.5 w-3.5 shrink-0 text-text-tertiary" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className={cn("block truncate text-base text-foreground", (row.group === "Çapraz sorgula" || row.group === "Seçiciler") && "font-mono text-xs")}>
                      {row.title}
                    </span>
                    {row.subtitle && <span className="block truncate text-xs text-text-tertiary">{row.subtitle}</span>}
                  </span>
                  {i === active && <CornerDownLeft aria-hidden className="h-3.5 w-3.5 shrink-0 text-text-tertiary" />}
                </button>
              </li>
            );
          })}
        </ul>
      </DialogContent>
    </Dialog>
  );
}


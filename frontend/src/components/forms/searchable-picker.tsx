"use client";

import { useId, useMemo, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { matches } from "@/lib/format";
import { cn } from "@/lib/utils";

const scrollToActive = (el: HTMLElement | null) => el?.scrollIntoView({ block: "nearest" });

export interface PickerItem {
  id: string;
  label: string;
  sublabel?: string;
}

type SingleProps = {
  multiple?: false;
  value: string | null;
  onChange: (id: string | null) => void;
};

type MultiProps = {
  multiple: true;
  value: string[];
  onChange: (ids: string[]) => void;
};

type SearchablePickerProps = {
  items: PickerItem[];
  placeholder?: string;
  emptyText?: string;
  /** Dışarıdaki `<Label htmlFor>` bunu hedefler. */
  id?: string;
  /** Erişilebilir isim, görünür bir etiket olmadığında. */
  "aria-label"?: string;
  /** Liste hâlâ geliyor: "kayıt yok" demesin. */
  loading?: boolean;
} & (SingleProps | MultiProps);

const LIMIT = 60;

/** Aranabilir seçim alanı (tek ya da çok). Liste alan odaktayken açılır; ↑ ↓ gezer, Enter seçer,
 * Esc kapatır. Arama Türkçe katlar: "istanbul", "İstanbul"u bulur. */
export function SearchablePicker(props: SearchablePickerProps) {
  const { items, placeholder = "Ara…", emptyText = "Eşleşen kayıt yok", id } = props;
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => items.filter((i) => matches(query, i.label, i.sublabel)), [items, query]);
  const shown = filtered.slice(0, LIMIT);
  const selectedIds = props.multiple ? props.value : props.value ? [props.value] : [];

  function toggle(itemId: string) {
    if (props.multiple) {
      const has = props.value.includes(itemId);
      props.onChange(has ? props.value.filter((v) => v !== itemId) : [...props.value, itemId]);
      return;
    }
    const clearing = props.value === itemId;
    props.onChange(clearing ? null : itemId);
    setQuery("");
    setOpen(false);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) return setOpen(true);
      setActive((a) => (e.key === "ArrowDown" ? Math.min(shown.length - 1, a + 1) : Math.max(0, a - 1)));
    } else if (e.key === "Enter" && open && shown[active]) {
      e.preventDefault();
      toggle(shown[active].id);
    } else if (e.key === "Escape" && open) {
      // Diyaloğu değil yalnızca listeyi kapatır.
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    }
  }

  return (
    <div
      ref={wrap}
      className="flex flex-col gap-1.5"
      onBlur={(e) => {
        if (!wrap.current?.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      {selectedIds.length > 0 && (
        <ul className="flex flex-col gap-1">
          {selectedIds.map((sid) => {
            const item = items.find((i) => i.id === sid);
            return (
              <li key={sid} className="flex min-h-8 items-center gap-2 rounded-md bg-line py-1 pr-1 pl-2.5 text-sm">
                <span className="min-w-0 flex-1 break-words">
                  {item?.label ?? "Yükleniyor…"}
                  {item?.sublabel && <span className="ml-2 text-[0.8125rem] text-text-secondary">{item.sublabel}</span>}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    toggle(sid);
                    setTimeout(() => input.current?.focus(), 0);
                  }}
                  aria-label={`${item?.label ?? "Seçili kayıt"}: seçimi kaldır`}
                  className="flex size-6 shrink-0 items-center justify-center rounded-sm text-text-secondary hover:text-foreground"
                >
                  <X aria-hidden className="size-3.5" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {(props.multiple || selectedIds.length === 0) && (
        <Input
          ref={input}
          id={id}
          role="combobox"
          autoComplete="off"
          spellCheck={false}
          aria-label={props["aria-label"]}
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={open && shown[active] ? `${listId}-${active}` : undefined}
          value={query}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
        />
      )}
      {open && (
        <div
          id={listId}
          role="listbox"
          tabIndex={-1}
          aria-label="Seçenekler"
          aria-multiselectable={props.multiple ? true : undefined}
          className="max-h-52 overflow-y-auto overscroll-contain rounded-md border border-line-strong/60 bg-popover p-1"
        >
          {shown.map((item, i) => {
            const selected = selectedIds.includes(item.id);
            return (
              <div
                key={item.id}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={selected}
                ref={i === active ? scrollToActive : undefined}
                onMouseDown={(e) => e.preventDefault()}
                onMouseMove={() => setActive(i)}
                onClick={() => toggle(item.id)}
                className={cn("flex cursor-pointer items-start justify-between gap-2 rounded-sm px-2 py-1.5 text-sm", i === active && "bg-line")}
              >
                <span className="min-w-0 break-words">
                  {item.label}
                  {item.sublabel && <span className="ml-2 text-[0.8125rem] text-text-tertiary">{item.sublabel}</span>}
                </span>
                {selected && <Check aria-hidden className="mt-0.5 size-3.5 shrink-0" />}
              </div>
            );
          })}
          {filtered.length === 0 && <p className="px-2 py-1.5 text-[0.8125rem] text-text-secondary">{props.loading ? "Liste yükleniyor…" : items.length ? emptyText : "Henüz kayıt yok"}</p>}
          {filtered.length > LIMIT && (
            <p className="px-2 py-1.5 text-[0.8125rem] text-text-tertiary">{filtered.length - LIMIT} kayıt daha var, aramayı daralt</p>
          )}
        </div>
      )}
    </div>
  );
}

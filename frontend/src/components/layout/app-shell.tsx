"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Menu, Search, X } from "lucide-react";
import { api } from "@/lib/api";
import { fmtInt } from "@/lib/format";
import { CHAIN, STATIONS, TOOLS, locate, type NavPage, type NavStation } from "@/lib/nav";
import type { Priority } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { CommandPalette, openPalette } from "@/components/layout/command-palette";
import { DocumentTitleProvider } from "@/components/layout/document-title";
import { PageHelpButton } from "@/components/layout/page-help-button";
import { PRIORITY_TEXT_VAR } from "@/components/provenance/priority";
import { Kbd } from "@/components/ui/kbd";

type Counts = { inbox: number; queue: number; topPriority: Priority | null };

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const here = locate(pathname);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  // Sayaçlar canlı: arkada bir şey düştüğünü kullanıcı gezinmeden de görür.
  const inbox = useApi(() => api.inbox.count(), [pathname], { pollMs: 30_000 });
  const queue = useApi(() => api.observations.queueCount(), [pathname], { pollMs: 60_000 });
  const counts: Counts = {
    inbox: inbox.data?.new ?? 0,
    queue: queue.data?.pending ?? 0,
    topPriority: inbox.data?.top_priority ?? null,
  };
  const offline = Boolean(inbox.error && queue.error);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <DocumentTitleProvider page={here?.page.label ?? null}>
      <a
        href="#icerik"
        className="fixed top-2 left-2 z-100 -translate-y-16 rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground focus:translate-y-0"
      >
        İçeriğe geç
      </a>
      <div className="min-h-dvh lg:pl-52">
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-52 flex-col border-r border-line bg-well lg:flex">
          <Link href="/" className="flex h-12 shrink-0 items-center gap-2.5 px-4 font-display text-base font-semibold tracking-tight">
            <Mark />
            OsintLab
          </Link>
          <button
            type="button"
            onClick={openPalette}
            className="mx-3 mt-1 mb-5 flex h-8 items-center gap-2 rounded-md border border-line px-2.5 text-[0.8125rem] text-text-secondary transition-colors hover:border-line-strong hover:text-foreground"
          >
            <Search aria-hidden className="size-3.5" />
            Ara
            <Kbd className="ml-auto">Ctrl K</Kbd>
          </button>
          <nav aria-label="Analiz zinciri" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3">
            <ol className="relative flex flex-col">
              {CHAIN.map((s, i) => (
                <StationLink key={s.key} station={s} active={here?.station.key === s.key} counts={counts} first={i === 0} last={i === CHAIN.length - 1} />
              ))}
            </ol>
            <div className="mt-6 border-t border-line pt-4">
              <StationLink station={TOOLS} active={here?.station.key === TOOLS.key} counts={counts} />
            </div>
          </nav>
          <p role="status" className="shrink-0 px-4 py-4 text-xs leading-relaxed text-text-tertiary">
            {offline ? <span className="text-priority-critical-text">Backend yanıt vermiyor</span> : "Yerelde çalışıyor"}
          </p>
        </aside>

        <div className="sticky top-0 z-30 border-b border-line bg-background">
          <div className="flex h-12 items-center gap-2 px-4 lg:hidden">
            <Link href="/" className="flex items-center gap-2.5 font-display text-base font-semibold tracking-tight">
              <Mark />
              OsintLab
            </Link>
            <button type="button" aria-label="Ara" onClick={openPalette} className="ml-auto flex size-10 items-center justify-center rounded-md text-text-secondary hover:text-foreground">
              <Search aria-hidden className="size-4.5" />
            </button>
            <PageHelpButton className="size-10" />
            <button
              ref={menuButton}
              type="button"
              aria-label={menuOpen ? "Menüyü kapat" : "Menüyü aç"}
              aria-expanded={menuOpen}
              aria-controls="mobil-menu"
              onClick={() => setMenuOpen((o) => !o)}
              className="-mr-2 flex size-10 items-center justify-center rounded-md text-foreground"
            >
              {menuOpen ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
            </button>
          </div>
          {menuOpen && (
            <nav id="mobil-menu" aria-label="Bütün sayfalar" className="max-h-[calc(100dvh-3rem)] overflow-y-auto overscroll-contain border-t border-line px-4 pt-2 pb-6 lg:hidden">
              {STATIONS.map((s) => (
                <div key={s.key} className="grid grid-cols-[5.5rem_minmax(0,1fr)] border-b border-line py-2 last:border-0">
                  <span className="field-label pt-2.5">{s.label}</span>
                  <div className="flex flex-col">
                    {s.pages.map((p) => (
                      <Link
                        key={p.href}
                        href={p.href}
                        aria-current={here?.page.href === p.href ? "page" : undefined}
                        onClick={() => setMenuOpen(false)}
                        className={cn("flex min-h-10 items-center justify-between gap-3 text-base", here?.page.href === p.href ? "font-medium text-foreground" : "text-text-secondary")}
                      >
                        {p.label}
                        <PageCount page={p} counts={counts} />
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </nav>
          )}
          {here && !menuOpen && (
            <div className="flex items-stretch lg:h-12 lg:pr-5">
              <PageTabs station={here.station} current={here.page.href} counts={counts} />
              <PageHelpButton className="my-auto ml-auto hidden size-8 lg:flex" />
            </div>
          )}
        </div>

        <main id="icerik" tabIndex={-1} className="min-w-0 outline-none">
          {children}
        </main>
        <CommandPalette />
      </div>
    </DocumentTitleProvider>
  );
}

function PageTabs({ station, current, counts }: { station: NavStation; current: string; counts: Counts }) {
  const active = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    active.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [current]);
  return (
    <nav aria-label={`${station.label} sayfaları`} className="flex min-w-0 gap-6 overflow-x-auto px-4 [scrollbar-width:none] md:px-8">
      {station.pages.map((p) => {
        const on = p.href === current;
        return (
          <Link
            key={p.href}
            ref={on ? active : undefined}
            href={p.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "-mb-px flex h-10 shrink-0 items-center gap-1.5 border-b-2 font-display text-[0.9375rem] font-medium whitespace-nowrap transition-colors focus-visible:-outline-offset-2 lg:h-12",
              on ? "border-primary text-foreground" : "border-transparent text-text-secondary hover:text-foreground"
            )}
          >
            {p.label}
            <PageCount page={p} counts={counts} />
          </Link>
        );
      })}
    </nav>
  );
}

function StationLink({ station, active, counts, first, last }: { station: NavStation; active: boolean; counts: Counts; first?: boolean; last?: boolean }) {
  const chained = first !== undefined;
  const counted = station.pages.find((p) => p.count);
  const inner = (
    <Link
      href={station.pages[0].href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "relative flex h-10 items-center gap-3 rounded-md px-1.5 font-display text-[0.9375rem] font-medium transition-colors",
        active ? "text-foreground" : "text-text-secondary hover:text-foreground"
      )}
    >
      {/* Zincir: duraklar arası ince çizgi, bulunulan durak dolu. */}
      {chained && !first && <span aria-hidden className="absolute top-0 left-[0.65rem] h-[0.9rem] w-px bg-line-strong/60" />}
      {chained && !last && <span aria-hidden className="absolute bottom-0 left-[0.65rem] h-[0.9rem] w-px bg-line-strong/60" />}
      <span aria-hidden className={cn("size-[0.5625rem] shrink-0 border", active ? "border-primary bg-primary" : "border-line-strong")} />
      {station.label}
      {counted && <PageCount page={counted} counts={counts} className="ml-auto" />}
    </Link>
  );
  return chained ? <li>{inner}</li> : inner;
}

/** Gelen Kutusu sayacı en acil kaydın öncelik renginde; kuyruk bir alarm değil iş yüküdür, renksiz. */
function PageCount({ page, counts, className }: { page: NavPage; counts: Counts; className?: string }) {
  if (!page.count) return null;
  const n = counts[page.count];
  if (!n) return null;
  const color = page.count === "inbox" && counts.topPriority ? PRIORITY_TEXT_VAR[counts.topPriority] : undefined;
  return (
    <span className={cn("text-[0.8125rem] text-text-tertiary tabular-nums", className)} style={color ? { color } : undefined}>
      <span className="sr-only">{page.count === "inbox" ? "yeni bildirim: " : "bekleyen gözlem: "}</span>
      {fmtInt(n)}
    </span>
  );
}

/** Marka işareti: eşik çentikli güven ekseni. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 20 20" className={cn("size-5", className)}>
      <path d="M1.5 14.5h17M1.5 11.5v6M9.2 12.5v4M12.6 12.5v4M16 12.5v4" stroke="currentColor" strokeWidth="1.3" fill="none" />
      <path d="M10.9 9.5 7.9 3.5h6z" fill="currentColor" />
    </svg>
  );
}

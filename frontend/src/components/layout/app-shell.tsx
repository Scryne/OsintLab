"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Search, Waypoints } from "lucide-react";
import { api } from "@/lib/api";
import { fmtInt } from "@/lib/format";
import { CHAIN, STATIONS, locate, type NavPage } from "@/lib/nav";
import type { Priority } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { cn } from "@/lib/utils";
import { CommandPalette, openPalette } from "@/components/layout/command-palette";
import { DocumentTitleProvider } from "@/components/layout/document-title";
import { PageHelpButton } from "@/components/layout/page-help-button";
import { PRIORITY_TEXT_VAR } from "@/components/provenance/priority";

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
        className="fixed top-2 left-2 z-100 -translate-y-16 rounded-md bg-primary px-3 py-2 text-base font-medium text-primary-foreground focus:translate-y-0"
      >
        İçeriğe geç
      </a>
      <div className="min-h-dvh max-lg:pb-[calc(3.75rem+env(safe-area-inset-bottom))] lg:pl-62">
        <aside aria-label="Kenar çubuğu" className="cam-cubuk fixed inset-y-0 left-0 z-30 hidden w-62 flex-col border-r border-line lg:flex">
          <Link href="/" className="mx-3 mt-4 mb-2 flex h-10 shrink-0 items-center gap-2.5 rounded-md px-2.5 text-lg font-semibold tracking-[-0.02em]">
            <Mark className="size-7" />
            OsintLab
          </Link>
          <nav aria-label="Bütün sayfalar" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3 [scrollbar-width:none]">
            {STATIONS.map((s) => (
              <section key={s.key} aria-label={s.label}>
                {s.key !== "masa" && <h2 className="px-2.5 pt-2 pb-0.5 text-sm text-text-tertiary">{s.label}</h2>}
                <ul>
                  {s.pages.map((p) => (
                    <li key={p.href}>
                      <MenuLink page={p} active={here?.page.href === p.href} counts={counts} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </nav>
          <Durum offline={offline} className="tas mx-3 mb-3 shrink-0 rounded-lg px-3 py-2" />
        </aside>

        {/* Telefon: bulunulan sayfanın adı menünün kendisidir; yatay kayan sekme yok, hiçbir sayfa kesilmez. */}
        <div className="cam-cubuk sticky top-0 z-30 border-b border-line lg:hidden">
          <div className="flex h-14 items-center gap-1 pr-2 pl-3">
            <button
              ref={menuButton}
              type="button"
              aria-expanded={menuOpen}
              aria-controls="mobil-menu"
              onClick={() => setMenuOpen((o) => !o)}
              className="flex h-11 min-w-0 items-center gap-2.5 rounded-md px-1 text-lg font-semibold"
            >
              <Mark className="size-7 shrink-0" />
              <span className="truncate">{here?.page.label ?? "OsintLab"}</span>
              <ChevronDown aria-hidden className={cn("size-4.5 shrink-0 text-text-secondary transition-transform duration-150", menuOpen && "rotate-180")} />
              <span className="sr-only">{menuOpen ? "Menüyü kapat" : "Bütün sayfaları aç"}</span>
            </button>
            <button type="button" aria-label="Ara" onClick={openPalette} className="ml-auto flex size-11 shrink-0 items-center justify-center rounded-md text-text-secondary">
              <Search aria-hidden className="size-5" />
            </button>
            <PageHelpButton className="size-11" />
          </div>
          {menuOpen && (
            <nav id="mobil-menu" aria-label="Bütün sayfalar" className="max-h-[calc(100dvh-7.5rem)] overflow-y-auto overscroll-contain bg-surface px-3 pt-1 pb-6 shadow-2xl shadow-black/60">
              {[...STATIONS].sort((a, b) => Number(b.key === here?.station.key) - Number(a.key === here?.station.key)).map((s) => (
                <div key={s.key} className="pt-4">
                  <span className="field-label px-2.5">{s.label}</span>
                  <div className="mt-1 grid grid-cols-2 gap-1">
                    {s.pages.map((p) => (
                      <MenuLink key={p.href} page={p} active={here?.page.href === p.href} counts={counts} onClick={() => setMenuOpen(false)} />
                    ))}
                  </div>
                </div>
              ))}
              <Durum offline={offline} className="px-2.5 pt-5" />
            </nav>
          )}
        </div>

        <main id="icerik" tabIndex={-1} className="min-w-0 outline-none">
          {children}
        </main>
        <CommandPalette />
        <nav aria-label="Duraklar" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 cam-cubuk border-t border-line px-1 pb-[env(safe-area-inset-bottom)] lg:hidden">
          {CHAIN.map((s) => {
            const on = here?.station.key === s.key;
            const counted = s.pages.find((p) => p.count);
            return (
              <Link
                key={s.key}
                href={s.pages[0].href}
                aria-current={on ? "true" : undefined}
                className={cn("my-1.5 flex h-12 flex-col items-center justify-center rounded-md text-sm leading-tight font-medium", on ? "secili-yuzey" : "text-text-secondary")}
              >
                {s.label}
                {counted && <PageCount page={counted} counts={counts} />}
              </Link>
            );
          })}
        </nav>
      </div>
    </DocumentTitleProvider>
  );
}

function MenuLink({ page, active, counts, onClick }: { page: NavPage; active: boolean; counts: Counts; onClick?: () => void }) {
  const Icon = page.icon;
  return (
    <Link
      href={page.href}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={cn("flex min-h-7.5 items-center gap-2.5 rounded-md px-2.5 text-base transition-colors max-lg:min-h-11", active ? "secili-yuzey font-medium lg:min-h-9" : "text-text-secondary hover:bg-[#ffffff0f] hover:text-foreground")}
    >
      <Icon aria-hidden strokeWidth={1.6} className={cn("size-4.5 shrink-0", !active && "opacity-75")} />
      <span className="min-w-0 flex-1">{page.label}</span>
      <PageCount page={page} counts={counts} />
    </Link>
  );
}

function Durum({ offline, className }: { offline: boolean; className?: string }) {
  return (
    <p role="status" className={cn("flex items-center gap-2.5 text-sm text-text-secondary", className)}>
      <span aria-hidden className={cn("size-2 rounded-full", offline ? "bg-karsi" : "bg-karar")} />
      {offline ? <span className="text-priority-critical-text">Backend yanıt vermiyor</span> : "Yerelde çalışıyor"}
    </p>
  );
}

/** Gelen Kutusu sayacı en acil kaydın öncelik renginde; kuyruk bir alarm değil iş yüküdür, renksiz. */
function PageCount({ page, counts, className }: { page: NavPage; counts: Counts; className?: string }) {
  if (!page.count) return null;
  const n = counts[page.count];
  if (!n) return null;
  const color = page.count === "inbox" && counts.topPriority ? PRIORITY_TEXT_VAR[counts.topPriority] : undefined;
  return (
    <span className={cn("text-sm font-medium tabular-nums", className)} style={color ? { color } : undefined}>
      <span className="sr-only">{page.count === "inbox" ? "yeni bildirim: " : "bekleyen gözlem: "}</span>
      {fmtInt(n)}
    </span>
  );
}

/** Marka işareti: birbirine bağlanan kayıtlar. */
export function Mark({ className }: { className?: string }) {
  return (
    <span aria-hidden className={cn("grid size-7 place-items-center rounded-[28%] bg-(image:--gumus) text-karar-ink", className)}>
      <Waypoints strokeWidth={2} className="size-[62%]" />
    </span>
  );
}

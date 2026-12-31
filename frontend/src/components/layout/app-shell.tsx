"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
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
        className="fixed top-2 left-2 z-100 -translate-y-16 rounded-md bg-primary px-3 py-2 text-base font-medium text-primary-foreground focus:translate-y-0"
      >
        İçeriğe geç
      </a>
      <div className="min-h-dvh max-lg:pb-[calc(3.75rem+env(safe-area-inset-bottom))] lg:pl-26">
        <aside aria-label="Kenar çubuğu" className="fixed inset-y-0 left-0 z-30 hidden w-26 flex-col items-stretch lg:flex">
          <Link href="/" aria-label="OsintLab, Masa" className="mx-auto mt-4 mb-3 flex size-12 items-center justify-center rounded-lg">
            <Mark className="size-10" />
          </Link>
          <nav aria-label="Analiz zinciri" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3 [scrollbar-width:none]">
            <ol className="flex flex-col gap-1">
              {CHAIN.map((s) => (
                <li key={s.key}>
                  <StationLink station={s} active={here?.station.key === s.key} counts={counts} />
                </li>
              ))}
            </ol>
            <div className="mt-5">
              <StationLink station={TOOLS} active={here?.station.key === TOOLS.key} counts={counts} />
            </div>
          </nav>
          <p role="status" className="shrink-0 px-2 pb-4 text-center text-sm leading-snug text-text-tertiary">
            {offline ? <span className="text-priority-critical-text">Backend yanıt vermiyor</span> : "Yerelde çalışıyor"}
          </p>
        </aside>

        <div className="sticky top-0 z-30 bg-[linear-gradient(180deg,#164a54_70%,#164a5400)] lg:bg-none">
          {/* Telefon: bulunulan sayfanın adı menünün kendisidir; yatay kayan sekme yok, hiçbir sayfa kesilmez. */}
          <div className="flex h-14 items-center gap-1 pr-2 pl-3 lg:hidden">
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
            <nav id="mobil-menu" aria-label="Bütün sayfalar" className="max-h-[calc(100dvh-7.5rem)] overflow-y-auto overscroll-contain bg-surface px-3 pt-1 pb-6 shadow-2xl shadow-black/60 lg:hidden">
              {[...STATIONS].sort((a, b) => Number(b.key === here?.station.key) - Number(a.key === here?.station.key)).map((s) => (
                <div key={s.key} className="pt-4">
                  <span className="field-label px-3">{s.label}</span>
                  <div className="mt-1 grid grid-cols-2 gap-1">
                    {s.pages.map((p) => (
                      <Link
                        key={p.href}
                        href={p.href}
                        aria-current={here?.page.href === p.href ? "page" : undefined}
                        onClick={() => setMenuOpen(false)}
                        className={cn("flex min-h-11 items-center justify-between gap-2 rounded-md px-3 text-base", here?.page.href === p.href ? "secili-yuzey font-semibold" : "bg-[#ffffff0d] text-text-secondary")}
                      >
                        {p.label}
                        <PageCount page={p} counts={counts} />
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
              <p role="status" className="px-3 pt-5 text-sm text-text-tertiary">
                {offline ? <span className="text-priority-critical-text">Backend yanıt vermiyor</span> : "Yerelde çalışıyor"}
              </p>
            </nav>
          )}
          <div className="hidden h-16 items-center gap-3 pr-8 pl-6 lg:flex">
            {here && <PageTabs station={here.station} current={here.page.href} counts={counts} />}
            <button
              type="button"
              onClick={openPalette}
              className="ml-auto flex h-10 shrink-0 xl:w-72 items-center gap-2.5 rounded-md bg-[#0000002e] px-3 text-base text-text-secondary shadow-[inset_0_1px_3px_#0006] transition-colors hover:text-foreground"
            >
              <Search aria-hidden className="size-4" />
              <span>
                <span className="max-xl:sr-only">Varlık, olay, iddia </span>
                <span className="max-xl:capitalize">ara</span>
              </span>
              <Kbd className="ml-auto max-xl:hidden">Ctrl K</Kbd>
            </button>
            <PageHelpButton className="size-10" />
          </div>
        </div>

        <main id="icerik" tabIndex={-1} className="min-w-0 outline-none">
          {children}
        </main>
        <CommandPalette />
        <nav aria-label="Duraklar" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-6 bg-[#123d46] px-1 pb-[env(safe-area-inset-bottom)] shadow-[0_-14px_24px_-14px_#000a,inset_0_1px_0_#ffffff1a] lg:hidden">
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

function PageTabs({ station, current, counts }: { station: NavStation; current: string; counts: Counts }) {
  if (station.pages.length < 2) return null;
  return (
    <nav aria-label={`${station.label} sayfaları`} className="flex min-w-0 gap-1">
      {station.pages.map((p) => {
        const on = p.href === current;
        return (
          <Link
            key={p.href}
            href={p.href}
            aria-current={on ? "page" : undefined}
            className={cn(
              "flex h-10 shrink-0 items-center gap-2 rounded-md px-3 text-base font-medium whitespace-nowrap transition-colors",
              on ? "bg-[#ffffff1f] text-foreground shadow-[inset_0_1px_0_#ffffff24]" : "text-text-secondary hover:bg-[#ffffff0d] hover:text-foreground"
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

function StationLink({ station, active, counts }: { station: NavStation; active: boolean; counts: Counts }) {
  const counted = station.pages.find((p) => p.count);
  return (
    <Link
      href={station.pages[0].href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "flex min-h-12 flex-col items-center justify-center rounded-lg py-2 text-base font-medium transition-colors",
        active ? "secili-yuzey" : "text-text-secondary hover:bg-[#ffffff0d] hover:text-foreground"
      )}
    >
      {station.label}
      {counted && <PageCount page={counted} counts={counts} />}
    </Link>
  );
}

/** Gelen Kutusu sayacı en acil kaydın öncelik renginde; kuyruk bir alarm değil iş yüküdür, renksiz. */
function PageCount({ page, counts, className }: { page: NavPage; counts: Counts; className?: string }) {
  if (!page.count) return null;
  const n = counts[page.count];
  if (!n) return null;
  const color = page.count === "inbox" && counts.topPriority ? PRIORITY_TEXT_VAR[counts.topPriority] : undefined;
  return (
    <span className={cn("text-sm font-semibold tabular-nums opacity-90", className)} style={color ? { color } : undefined}>
      <span className="sr-only">{page.count === "inbox" ? "yeni bildirim: " : "bekleyen gözlem: "}</span>
      {fmtInt(n)}
    </span>
  );
}

/** Marka işareti: iki kol tek yatağa iner. Üstte kaynak, altta bağımsız kaynak, ortada belge. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 40 40" className={cn("size-8", className)}>
      <path d="M2 4h6c13 0 14 14 30 14v-7C26 11 24-3 8-3H2z" transform="translate(0 3)" fill="var(--kaynak)" />
      <path d="M2 37h6c13 0 14-14 30-14v7C26 30 24 44 8 44H2z" transform="translate(0 -4)" fill="var(--bagimsiz)" />
      <path d="M2 18.5h36v3H2z" fill="var(--belge)" />
    </svg>
  );
}

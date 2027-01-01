import { Archive, Briefcase, CalendarDays, Crosshair, Equal, Eye, FolderLock, GitFork, Inbox, LayoutDashboard, Link2, ListChecks, Newspaper, Rss, ShieldCheck, Sparkles, UserPlus, Users, Waypoints, Wrench, type LucideIcon } from "lucide-react";

/** Analiz zinciri: gezinmenin tek tanımı (DESIGN.md "Layout").
 *
 * Duraklar analistin iş sırasıdır. Bir sayfa tek durağa aittir; detay sayfaları en uzun eşleşen
 * maddenin altında sayılır. Yeni sayfa eklenince yalnızca burası değişir. */
export type NavPage = { href: string; label: string; icon: LucideIcon; count?: "inbox" | "queue" };
export type NavStation = { key: string; label: string; pages: NavPage[] };

export const CHAIN: NavStation[] = [
  {
    key: "masa",
    label: "Masa",
    pages: [
      { href: "/", label: "Masa", icon: LayoutDashboard },
      { href: "/inbox", label: "Gelen Kutusu", icon: Inbox, count: "inbox" },
    ],
  },
  {
    key: "topla",
    label: "Topla",
    pages: [
      { href: "/observations", label: "Gözlemler", icon: Eye },
      { href: "/sources", label: "Kaynaklar", icon: Newspaper },
      { href: "/collectors", label: "Toplayıcılar", icon: Rss },
    ],
  },
  {
    key: "tart",
    label: "Tart",
    pages: [
      { href: "/observations/queue", label: "Terfi Kuyruğu", icon: ListChecks, count: "queue" },
      { href: "/entities/candidates", label: "Varlık Adayları", icon: UserPlus },
      { href: "/claims/mentions", label: "Bağ Adayları", icon: Link2 },
      { href: "/entities/relations", label: "İlişki Adayları", icon: GitFork },
      { href: "/entities/same-as", label: "Olası Eşleşmeler", icon: Equal },
    ],
  },
  {
    key: "dogrula",
    label: "Doğrula",
    pages: [
      { href: "/corroboration", label: "Doğrulama", icon: ShieldCheck },
      { href: "/evidence", label: "Kanıt Kasası", icon: FolderLock },
      { href: "/archive", label: "Kaynak Arşivi", icon: Archive },
    ],
  },
  {
    key: "coz",
    label: "Çöz",
    pages: [
      { href: "/entities", label: "Varlıklar", icon: Users },
      { href: "/events", label: "Olaylar", icon: CalendarDays },
      { href: "/graph", label: "Graf", icon: Waypoints },
      { href: "/selectors", label: "Seçiciler", icon: Crosshair },
    ],
  },
  {
    key: "dosyala",
    label: "Dosyala",
    pages: [{ href: "/investigations", label: "Soruşturmalar", icon: Briefcase }],
  },
];

export const TOOLS: NavStation = {
  key: "araclar",
  label: "Araçlar",
  pages: [
    { href: "/enrichment", label: "Zenginleştirme", icon: Sparkles },
    { href: "/tools", label: "Araç Rehberi", icon: Wrench },
  ],
};

export const STATIONS = [...CHAIN, TOOLS];

/** Menüde kendi satırı olmayan yolların ait olduğu sayfa. */
const OWNER: Record<string, string> = { "/claims/view": "/corroboration" };

export function locate(pathname: string): { station: NavStation; page: NavPage } | null {
  const path = OWNER[pathname] ?? pathname;
  let best: { station: NavStation; page: NavPage } | null = null;
  for (const station of STATIONS) {
    for (const page of station.pages) {
      const hit = page.href === "/" ? path === "/" : path === page.href || path.startsWith(`${page.href}/`);
      if (hit && (!best || page.href.length > best.page.href.length)) best = { station, page };
    }
  }
  return best;
}

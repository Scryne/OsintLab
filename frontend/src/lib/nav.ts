/** Analiz zinciri: gezinmenin tek tanımı (DESIGN.md "Layout").
 *
 * Duraklar analistin iş sırasıdır. Bir sayfa tek durağa aittir; detay sayfaları en uzun eşleşen
 * maddenin altında sayılır. Yeni sayfa eklenince yalnızca burası değişir. */
export type NavPage = { href: string; label: string; count?: "inbox" | "queue" };
export type NavStation = { key: string; label: string; pages: NavPage[] };

export const CHAIN: NavStation[] = [
  {
    key: "masa",
    label: "Masa",
    pages: [
      { href: "/", label: "Masa" },
      { href: "/inbox", label: "Gelen Kutusu", count: "inbox" },
    ],
  },
  {
    key: "topla",
    label: "Topla",
    pages: [
      { href: "/observations", label: "Gözlemler" },
      { href: "/sources", label: "Kaynaklar" },
      { href: "/collectors", label: "Toplayıcılar" },
    ],
  },
  {
    key: "tart",
    label: "Tart",
    pages: [
      { href: "/observations/queue", label: "Terfi Kuyruğu", count: "queue" },
      { href: "/entities/candidates", label: "Varlık Adayları" },
      { href: "/claims/mentions", label: "Bağ Adayları" },
      { href: "/entities/relations", label: "İlişki Adayları" },
      { href: "/entities/same-as", label: "Olası Eşleşmeler" },
    ],
  },
  {
    key: "dogrula",
    label: "Doğrula",
    pages: [
      { href: "/corroboration", label: "Doğrulama" },
      { href: "/evidence", label: "Kanıt Kasası" },
      { href: "/archive", label: "Kaynak Arşivi" },
    ],
  },
  {
    key: "coz",
    label: "Çöz",
    pages: [
      { href: "/entities", label: "Varlıklar" },
      { href: "/events", label: "Olaylar" },
      { href: "/graph", label: "Graf" },
      { href: "/selectors", label: "Seçiciler" },
    ],
  },
  {
    key: "dosyala",
    label: "Dosyala",
    pages: [{ href: "/investigations", label: "Soruşturmalar" }],
  },
];

export const TOOLS: NavStation = {
  key: "araclar",
  label: "Araçlar",
  pages: [
    { href: "/enrichment", label: "Zenginleştirme" },
    { href: "/tools", label: "Araç Rehberi" },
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

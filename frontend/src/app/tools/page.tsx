"use client";

import { Suspense, useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { api } from "@/lib/api";
import { fmtInt, matches } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { Page, PageHeader, Section } from "@/components/desk/page";
import { Field } from "@/components/forms/form-dialog";
import { SunTool } from "@/components/pivot/sun-tool";
import { COST } from "@/components/pivot/tool-links";
import { Button } from "@/components/ui/button";
import { Choices } from "@/components/ui/choice";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";

const STEP = 60;
const ALL = "*";

/** Dış araçlar: sorgu kurucu, gölgeden saat ve katalog. Q25 sınırı katalogda uygulanmaz; kişi ve
 * kimlik araçları kendi kategorilerindedir. */
export default function ToolsPage() {
  const { data, error, loading, reload } = useApi(() => api.tools.catalog(), []);
  const [category, setCategory] = useState(ALL);
  const [source, setSource] = useState(ALL);
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(STEP);
  const sources = useMemo(() => new Map((data?.sources ?? []).map((s) => [s.id, s.label])), [data]);
  const tools = useMemo(
    () => (data?.tools ?? []).filter((t) => (category === ALL || t.category === category) && (source === ALL || (t.via ?? []).includes(source)) && matches(q, t.name, t.note, t.category_label)),
    [data, category, source, q]
  );
  const sourceItems = { [ALL]: "Paylaşan herkes", ...Object.fromEntries((data?.sources ?? []).map((s) => [s.id, `${s.label} (${s.count})`])) };

  return (
    <Page>
      <PageHeader
        title="Araçlar"
        lead="Dış servisler tarayıcında açılır, OsintLab onlara istek atmaz. Hangi hesapla ve hangi ağdan açacağın senin kararın."
      />
      <DorkBuilder />
      <Suspense fallback={null}>
        <SunTool />
      </Suspense>
      <Section title="Araç kataloğu" count={data?.tools.length ?? null}>
        <div className="flex flex-wrap gap-2">
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(STEP);
            }}
            placeholder="Araç adı ya da ne yaptığı"
            aria-label="Araç ara"
            className="w-full sm:w-72"
          />
          <Select
            value={source}
            items={sourceItems}
            onValueChange={(v) => {
              if (!v) return;
              setSource(v);
              setLimit(STEP);
            }}
          >
            <SelectTrigger aria-label="Paylaşan kaynak" className="w-full sm:w-64">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(sourceItems).map(([v, label]) => (
                <SelectItem key={v} value={v}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Choices
          className="mt-3"
          label="Kategori"
          value={category}
          onChange={(v) => {
            setCategory(v);
            setLimit(STEP);
          }}
          options={[{ value: ALL, label: "Hepsi", count: data?.tools.length }, ...(data?.categories ?? []).map((c) => ({ value: c.id, label: c.label, count: c.count }))]}
        />
        <p role="status" className="mt-4 text-[0.8125rem] text-text-tertiary">
          {data ? `${fmtInt(tools.length)} araç` : ""}
        </p>
        {loading && !data && <SkeletonRows count={6} />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {data && tools.length === 0 && <EmptyState title="Eşleşen araç yok" description="Aramayı ya da kategoriyi gevşet." />}
        <ul className="mt-1 grid gap-x-10 border-t border-line md:grid-cols-2 xl:grid-cols-3">
          {tools.slice(0, limit).map((t) => (
            <li key={t.id} className="border-b border-line">
              <a href={t.url} target="_blank" rel="noopener noreferrer nofollow" className="group flex h-full items-start justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="font-medium group-hover:underline group-hover:underline-offset-3">{t.name}</span>
                  {t.note && <span className="block text-[0.8125rem] leading-snug text-pretty text-text-secondary">{t.note}</span>}
                  <span className="mt-0.5 block text-[0.8125rem] text-text-tertiary">
                    {[t.category_label, COST[t.cost], t.account && "hesap gerekir"].filter(Boolean).join(", ")}
                    {!!t.via?.length && `. Paylaşan: ${t.via.map((v) => sources.get(v) ?? v).join(", ")}`}
                  </span>
                </span>
                <ArrowUpRight aria-hidden className="mt-0.5 size-4 shrink-0 text-text-tertiary group-hover:text-foreground" />
              </a>
            </li>
          ))}
        </ul>
        {tools.length > limit && (
          <Button variant="outline" className="mt-4" onClick={() => setLimit((n) => n + STEP)}>
            Daha fazla göster ({fmtInt(tools.length - limit)} kaldı)
          </Button>
        )}
      </Section>
    </Page>
  );
}

const ENGINES = [
  { name: "Google", url: "https://www.google.com/search?q=" },
  { name: "Bing", url: "https://www.bing.com/search?q=" },
  { name: "DuckDuckGo", url: "https://duckduckgo.com/?q=" },
  { name: "Yandex", url: "https://yandex.com/search/?text=" },
];

const FIELDS = [
  { key: "terms", label: "Kelimeler", placeholder: "ransomware leak" },
  { key: "exact", label: "Tam ifade", placeholder: "Siemens AG" },
  { key: "site", label: "Yalnız bu sitelerde", placeholder: "gov.tr, europa.eu" },
  { key: "xsite", label: "Bu siteler hariç", placeholder: "wikipedia.org" },
  { key: "filetype", label: "Dosya türü", placeholder: "pdf, xlsx" },
  { key: "inurl", label: "Adreste geçen", placeholder: "admin" },
  { key: "intitle", label: "Başlıkta geçen", placeholder: "index of" },
  { key: "exclude", label: "Hariç kelimeler", placeholder: "job, career" },
  { key: "after", label: "Bu tarihten sonra", placeholder: "" },
] as const;
type Dork = Record<(typeof FIELDS)[number]["key"], string>;
const EMPTY = Object.fromEntries(FIELDS.map((f) => [f.key, ""])) as Dork;

const list = (v: string) => v.split(/[,\s]+/).filter(Boolean);
const quote = (v: string) => `"${v.trim().replace(/"/g, "")}"`;

/** Motorların ortak operatörleri kullanılır; sorgu açıkça gösterilir ki analist düzeltebilsin. */
function buildQuery(d: Dork): string {
  const types = list(d.filetype).map((t) => `filetype:${t}`);
  return [
    d.terms.trim(),
    d.exact.trim() && quote(d.exact),
    ...list(d.site).map((s) => `site:${s}`),
    ...list(d.xsite).map((s) => `-site:${s}`),
    types.length > 1 ? `(${types.join(" OR ")})` : types[0],
    d.inurl.trim() && `inurl:${d.inurl.trim()}`,
    d.intitle.trim() && `intitle:${quote(d.intitle)}`,
    ...list(d.exclude).map((w) => `-${w}`),
    d.after && `after:${d.after}`,
  ]
    .filter(Boolean)
    .join(" ");
}

function DorkBuilder() {
  const toast = useToast();
  const [d, setD] = useState(EMPTY);
  const query = buildQuery(d);
  return (
    <Section
      title="Arama sorgusu kur"
      aside={
        query && (
          <Button size="xs" variant="ghost" onClick={() => setD(EMPTY)}>
            Alanları temizle
          </Button>
        )
      }
    >
      <div className="grid gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
        {FIELDS.map((f) => (
          <Field key={f.key} id={`dork-${f.key}`} label={f.label}>
            <Input id={`dork-${f.key}`} type={f.key === "after" ? "date" : "text"} value={d[f.key]} onChange={(e) => setD((p) => ({ ...p, [f.key]: e.target.value }))} placeholder={f.placeholder} />
          </Field>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 border-t border-line pt-4">
        <output className="min-w-0 flex-1 basis-72 font-mono text-xs break-words" aria-label="Kurulan sorgu">
          {query || <span className="text-text-tertiary">Sorgu, alanları doldurdukça burada kurulur.</span>}
        </output>
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            variant="outline"
            disabled={!query}
            onClick={() =>
              navigator.clipboard.writeText(query).then(
                () => toast("Sorgu kopyalandı.", "success"),
                () => toast("Panoya yazılamadı. Sorguyu seçip elle kopyalayabilirsin.", "error")
              )
            }
          >
            Kopyala
          </Button>
          {ENGINES.map((e) =>
            query ? (
              <Button key={e.name} size="sm" variant="outline" nativeButton={false} render={<a href={`${e.url}${encodeURIComponent(query)}`} target="_blank" rel="noopener noreferrer nofollow" />}>
                {e.name}
              </Button>
            ) : (
              <Button key={e.name} size="sm" variant="outline" disabled>
                {e.name}
              </Button>
            )
          )}
        </div>
      </div>
    </Section>
  );
}

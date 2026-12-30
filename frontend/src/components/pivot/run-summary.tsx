"use client";

/* eslint-disable @typescript-eslint/no-explicit-any --
 * Dış veri özeti modüle göre şekil değiştiren bir JSON'dur. Her görünüm kendi modülünün alanlarını
 * okur; bilinmeyen modül ham JSON'a düşer. */

import { useState } from "react";
import { api } from "@/lib/api";
import { errText, fmtDate as fmtDay, fmtDateTime as fmtWhen, fmtInt, fmtPercent, fmtScore } from "@/lib/format";
import type { EnrichmentRun } from "@/lib/types-pivot";
import { RawText } from "@/components/desk/page";
import { Table as DeskTable, Td, Th } from "@/components/desk/table";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

type S = Record<string, any>;

const fmtDate = (v: unknown) => (typeof v === "string" && v ? fmtWhen(v) : null);
const day = (v: unknown) => (typeof v === "string" && v ? fmtDay(v) : null);
const count = (n: unknown) => fmtInt(typeof n === "number" ? n : 0);

function Facts({ rows }: { rows: [string, React.ReactNode][] }) {
  const shown = rows.filter(([, v]) => v !== null && v !== undefined && v !== "" && !(Array.isArray(v) && v.length === 0));
  if (!shown.length) return null;
  return (
    <dl className="grid grid-cols-[minmax(6rem,11rem)_minmax(0,1fr)] gap-x-5 gap-y-2">
      {shown.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="field-label pt-0.5">{k}</dt>
          <dd className="min-w-0 break-words">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

const Mono = ({ children }: { children: React.ReactNode }) => <span className="font-mono text-xs break-all">{children}</span>;
const Plain = ({ children }: { children: React.ReactNode }) => <p className="text-text-secondary">{children}</p>;

/** Kısa değer listesi. Kutucuk değil satır: çoğu değer uzundur ve kopyalanır. */
function Values({ items, mono = true }: { items?: (string | number)[]; mono?: boolean }) {
  if (!items?.length) return <span className="text-text-tertiary">yok</span>;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1">
      {items.map((it, i) => (
        <li key={`${i}-${it}`} className={cn("min-w-0 break-all", mono && "font-mono text-xs leading-5")}>
          {it}
        </li>
      ))}
    </ul>
  );
}

function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="link break-all">
      {children}
    </a>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <h4 className="field-label">{title}</h4>
      {children}
    </div>
  );
}

function ScrollList({ items, max = "max-h-48" }: { items: string[]; max?: string }) {
  if (!items?.length) return <Plain>Kayıt yok.</Plain>;
  return (
    <ul tabIndex={0} className={cn("untrusted overflow-y-auto px-3 py-2 leading-relaxed", max)}>
      {items.map((it, i) => (
        <li key={`${i}-${it}`} className="truncate" title={it}>
          {it}
        </li>
      ))}
    </ul>
  );
}

function Table({ head, rows, caption = "Dış kaynak yanıtı" }: { head: string[]; rows: React.ReactNode[][]; caption?: string }) {
  if (!rows.length) return <Plain>Kayıt yok.</Plain>;
  return (
    <DeskTable caption={caption}>
      <thead>
        <tr>
          {head.map((h) => (
            <Th key={h}>{h}</Th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => (
              <Td key={j}>{c ?? <span className="text-text-tertiary">–</span>}</Td>
            ))}
          </tr>
        ))}
      </tbody>
    </DeskTable>
  );
}

/** Dış kaynaktan gelen metin (NVD açıklaması, sayfa başlığı) güvenilmeyen veridir. */
const Untrusted = ({ children, source }: { children: React.ReactNode; source?: string }) => <RawText label={source ? `${source} metni` : "Sayfadan gelen metin"}>{children}</RawText>;

// --- Modül görünümleri ---------------------------------------------------------------

function Dns({ s }: { s: S }) {
  if (s.nxdomain) return <p className="text-priority-high-text">Alan adı çözülmüyor (NXDOMAIN).</p>;
  const records = (s.records ?? {}) as Record<string, string[]>;
  return (
    <div className="flex flex-col gap-3">
      <Facts rows={[["Çözümleyici", s.resolver], ["DNSSEC", s.dnssec_validated ? "doğrulandı" : "doğrulanmadı"]]} />
      <Table head={["Tür", "Değer"]} rows={Object.entries(records).map(([t, vals]) => [<span key="t" className="font-mono text-xs whitespace-nowrap">{t}</span>, <Values key="v" items={vals} />])} />
      {s.verification_tokens?.length > 0 && (
        <Section title="Site doğrulama belirteçleri (ortak sahiplik ipucu)">
          <Table head={["Servis", "Belirteç"]} rows={s.verification_tokens.map((v: any) => [v.service, <Mono key="k">{v.token}</Mono>])} />
        </Section>
      )}
      {s.spf_includes?.length > 0 && (
        <Section title="SPF ile yetkilendirilen gönderenler">
          <Values items={s.spf_includes} />
        </Section>
      )}
    </div>
  );
}

function Rdap({ s }: { s: S }) {
  if (s.registered === false) return <p className="text-priority-high-text">{s.note}</p>;
  const ev = s.events ?? {};
  return (
    <div className="flex flex-col gap-3">
      <Facts
        rows={[
          ["Ad", <Mono key="n">{s.name}</Mono>],
          ["Kayıt şirketi", s.registrar],
          ["Kayıt", day(ev.registration)],
          ["Yaş", s.age_days != null ? `${count(s.age_days)} gün` : null],
          ["Bitiş", day(ev.expiration)],
          ["Son değişiklik", day(ev["last changed"])],
          ["Durum", s.status?.length ? <Values key="st" items={s.status} mono={false} /> : null],
          ["Blok", s.start ? <Mono key="b">{`${s.start} – ${s.end}`}</Mono> : null],
          ["CIDR", s.cidrs?.length ? <Values key="c" items={s.cidrs} /> : null],
          ["Ülke", s.country],
          ["Ad sunucuları", s.nameservers?.length ? <Values key="ns" items={s.nameservers} /> : null],
          ["DNSSEC", s.secure_dns === undefined ? null : s.secure_dns ? "imzalı" : "imzasız"],
          ["Sunucu", <Mono key="srv">{s.server}</Mono>],
        ]}
      />
      {s.entities?.length > 0 && (
        <Section title="Kayıttaki taraflar">
          <Table
            head={["Rol", "Ad / kurum", "İletişim"]}
            rows={s.entities
              .filter((e: any) => !e.individual && (e.name || e.org || e.email))
              .slice(0, 12)
              .map((e: any) => [e.roles?.join(", "), e.org || e.name || e.handle, e.email ? <Mono key="e">{e.email}</Mono>  : null])}
          />
        </Section>
      )}
    </div>
  );
}

function Crtsh({ s }: { s: S }) {
  return (
    <div className="flex flex-col gap-3">
      <Facts
        rows={[
          ["Kaynak", s.provider],
          ["Sertifika", count(s.certificate_count)],
          ["İlk", day(s.first_issued)],
          ["Son", day(s.last_issued)],
          ["Joker sertifika", s.wildcard ? "var" : "yok"],
          ["Yayıncılar", s.issuers?.length ? <Values key="i" mono={false} items={s.issuers.map((i: any) => `${i[0]} (${count(i[1])})`)} /> : null],
        ]}
      />
      <Section title={`${count(s.subdomain_count)} alt alan adı${s.pivots_capped ? ", ilk 100 tanesi seçici olarak eklendi" : ""}`}>
        <ScrollList items={s.subdomains ?? []} max="max-h-64" />
      </Section>
    </div>
  );
}

function Wayback({ s }: { s: S }) {
  return (
    <div className="flex flex-col gap-3">
      <Facts
        rows={[
          ["İlk kopya", fmtDate(s.first_capture)],
          ["Son kopya", fmtDate(s.last_capture)],
          ["En yakın kopya", s.closest?.url ? <ExtLink key="c" href={s.closest.url}>{fmtDate(s.closest.timestamp) ?? "aç"}</ExtLink> : null],
          ["Türler", s.mimetypes?.length ? <Values key="m" items={s.mimetypes.map((m: any) => `${m[0]} (${count(m[1])})`)} /> : null],
        ]}
      />
      {s.notes?.length > 0 && <p className="text-[0.8125rem] text-priority-medium-text">{s.notes.join(" ")}</p>}
      {s.sample_urls?.length > 0 && (
        <Section title={`Arşivlenmiş adresler${s.sample_capped ? " (ilk 150)" : ""}`}>
          <ScrollList items={s.sample_urls.map((u: any) => u.url)} max="max-h-64" />
        </Section>
      )}
    </div>
  );
}

function InternetDb({ s }: { s: S }) {
  if (s.found === false) return <p className="text-text-secondary">Shodan bu IP için kayıt tutmuyor.</p>;
  return (
    <Facts
      rows={[
        ["Açık portlar", <Values key="p" items={s.ports} />],
        ["Bilinen açıklar", s.vulns?.length ? <Values key="v" items={s.vulns} /> : "yok"],
        ["Ana makine adları", <Values key="h" items={s.hostnames} />],
        ["Yazılım (CPE)", <Values key="c" items={s.cpes} />],
        ["Etiketler", <Values key="t" items={s.tags} mono={false} />],
      ]}
    />
  );
}

function RipeIp({ s }: { s: S }) {
  const loc = s.locations?.[0];
  return (
    <Facts
      rows={[
        ["Önek", <Mono key="p">{s.prefix}</Mono>],
        ["Duyuruluyor", s.announced ? "evet" : "hayır"],
        ["ASN", s.asns?.length ? <Values key="a" mono={false} items={s.asns.map((a: any) => `AS${a.asn} ${a.holder}`)} /> : null],
        ["Blok", s.block],
        ["Konum (GeoLite)", loc ? [loc.city, loc.country].filter(Boolean).join(", ") : null],
        ["Kötüye kullanım", s.abuse_contacts?.length ? <Values key="ab" items={s.abuse_contacts} /> : null],
      ]}
    />
  );
}

function RipeAsn({ s }: { s: S }) {
  return (
    <div className="flex flex-col gap-3">
      <Facts
        rows={[
          ["Sahibi", s.holder],
          ["Duyuruluyor", s.announced ? "evet" : "hayır"],
          ["Blok", s.block],
          ["Önek sayısı", `${count(s.prefix_count?.ipv4)} IPv4, ${count(s.prefix_count?.ipv6)} IPv6`],
        ]}
      />
      <Section title="IPv4 önekleri">
        <ScrollList items={s.prefixes_v4 ?? []} />
      </Section>
    </div>
  );
}

function Urlscan({ s }: { s: S }) {
  return (
    <div className="flex flex-col gap-2">
      <Plain>
        {count(s.total)} herkese açık tarama{s.has_more ? ", daha fazlası var" : ""}. Sorgu: <Mono>{s.query}</Mono>
      </Plain>
      <Table
        head={["Zaman", "Sayfa", "IP / ülke", "Sunucu"]}
        rows={(s.results ?? []).slice(0, 25).map((r: any) => [
          fmtDate(r.time),
          r.result ? <ExtLink key="r" href={r.result}>{r.title || r.domain || "tarama"}</ExtLink> : r.title,
          <Mono key="i">{[r.ip, r.country].filter(Boolean).join(", ")}</Mono>,
          r.server,
        ])}
      />
    </div>
  );
}

function Http({ s }: { s: S }) {
  return (
    <div className="flex flex-col gap-3">
      <Facts
        rows={[
          ["Başlık", s.title ? <Untrusted key="t">{s.title}</Untrusted> : null],
          ["Üretici yazılım", s.generator],
          [
            "Site simgesi (favicon, mmh3)",
            s.favicon_mmh3 != null ? (
              <span key="f" className="flex flex-wrap items-center gap-2">
                <Mono>{s.favicon_mmh3}</Mono>
                <ExtLink href={`https://www.shodan.io/search?query=http.favicon.hash%3A${s.favicon_mmh3}`}>Aynı simgeyi Shodan&apos;da ara</ExtLink>
              </span>
            ) : (
              s.favicon_note
            ),
          ],
          ["Analitik kimlikleri", s.analytics_ids?.length ? <Values key="a" items={s.analytics_ids} /> : "yok"],
        ]}
      />
      {s.external_hosts?.length > 0 && (
        <Section title="Bağlantı verdiği siteler">
          <Values items={s.external_hosts.map((h: any) => `${h[0]} (${count(h[1])})`)} />
        </Section>
      )}
    </div>
  );
}

function Kev({ s }: { s: S }) {
  if (!s.in_kev)
    return (
      <p className="text-text-secondary">
        CISA bu açığın gerçekte sömürüldüğünü kayda geçirmemiş (KEV kataloğu {s.catalog_version}).
      </p>
    );
  return (
    <div className="flex flex-col gap-3">
      <p className="font-medium text-priority-critical-text">Gerçekte sömürülüyor: CISA KEV kataloğunda.</p>
      <Facts
        rows={[
          ["Ürün", [s.vendor, s.product].filter(Boolean).join(" ")],
          ["Ad", s.name],
          ["Eklenme", day(s.date_added)],
          ["ABD kurumları için son tarih", day(s.due_date)],
          ["Fidye yazılımı", s.known_ransomware === "Known" ? "biliniyor" : "bilinmiyor"],
          ["CWE", s.cwes?.length ? <Values key="c" items={s.cwes} /> : null],
        ]}
      />
      {s.required_action && <Untrusted source="CISA">{s.required_action}</Untrusted>}
    </div>
  );
}

function Epss({ s }: { s: S }) {
  if (!s.found) return <p className="text-text-secondary">EPSS bu CVE için puan üretmemiş.</p>;
  return (
    <div className="flex flex-col gap-1.5">
      <p>
        <span className="font-display text-2xl font-medium tabular-nums">{fmtPercent(s.epss)}</span>
        <span className="ml-2.5 text-text-secondary">olasılıkla 30 gün içinde sömürülür</span>
      </p>
      <Plain>Puanlanan açıkların {fmtPercent(s.percentile)} kadarından yüksek.</Plain>
      <div className="h-1.5 w-full max-w-md bg-line" aria-hidden>
        <div className="h-full bg-priority-high" style={{ width: `${Math.max(1, s.percentile * 100)}%` }} />
      </div>
      <p className="text-[0.8125rem] text-text-tertiary">FIRST EPSS, {day(s.date)}</p>
    </div>
  );
}

function Nvd({ s }: { s: S }) {
  if (!s.found) return <p className="text-text-secondary">NVD bu CVE&apos;yi henüz yayımlamamış.</p>;
  return (
    <div className="flex flex-col gap-3">
      {s.description && <Untrusted source="NVD">{s.description}</Untrusted>}
      <Facts
        rows={[
          ["Durum", s.status],
          ["Yayın", day(s.published)],
          ["Kaynak", s.source],
          ["CWE", s.cwes?.length ? <Values key="c" items={s.cwes} /> : null],
          ["Etkilenen", s.affected?.length ? <Values key="a" mono={false} items={s.affected.slice(0, 15)} /> : null],
        ]}
      />
      {s.cvss?.length > 0 && (
        <Table
          head={["CVSS", "Puan", "Şiddet", "Vektör", "Kaynak"]}
          rows={s.cvss.map((c: any) => [c.version, fmtScore(c.score, 1), c.severity, <Mono key="v">{c.vector}</Mono>, c.source])}
        />
      )}
      {s.references?.length > 0 && (
        <Section title="Referanslar">
          <ul className="flex flex-col gap-1">
            {s.references.slice(0, 15).map((r: any, i: number) => (
              <li key={`${i}-${r.url}`} className="truncate">
                <ExtLink href={r.url}>{r.url}</ExtLink> {r.tags?.length ? <span className="text-[0.8125rem] text-text-tertiary">{r.tags.join(", ")}</span> : null}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

function Attack({ s }: { s: S }) {
  return (
    <div className="flex flex-col gap-3">
      <Facts
        rows={[
          ["Teknik", <span key="n" className="font-medium">{s.name}</span>],
          ["Üst teknik", s.parent ? `${s.parent.id} ${s.parent.name}` : null],
          ["Taktikler", <Values key="t" mono={false} items={s.tactics ?? []} />],
          ["Platformlar", <Values key="p" mono={false} items={s.platforms ?? []} />],
          ["MITRE", s.url ? <ExtLink key="u" href={s.url}>{s.id}</ExtLink> : null],
        ]}
      />
      {s.description && <Untrusted source="MITRE ATT&CK">{s.description.slice(0, 900)}</Untrusted>}
      {s.groups?.length > 0 && (
        <Section title={`Bu tekniği kullanan ${s.groups.length} grup`}>
          <Values mono={false} items={s.groups.map((g: any) => `${g.id} ${g.name}`)} />
        </Section>
      )}
      {s.software?.length > 0 && (
        <Section title={`${s.software.length} yazılım${s.software.length > 40 ? ", ilk 40" : ""}`}>
          <Values mono={false} items={s.software.slice(0, 40).map((g: any) => `${g.id} ${g.name}`)} />
        </Section>
      )}
      {s.mitigations?.length > 0 && (
        <Section title="Önlemler">
          <Values mono={false} items={s.mitigations.map((g: any) => `${g.id} ${g.name}`)} />
        </Section>
      )}
    </div>
  );
}

function Gdelt({ s }: { s: S }) {
  const toast = useToast();
  const [added, setAdded] = useState<Set<string>>(new Set());
  async function addObservation(a: any) {
    try {
      // Yayıncı adı metne eklenir: Google News bağlantısı yönlendirme olduğu için yayıncı
      // bilgisi aksi halde gözlemde kaybolurdu (doğrulama ekranı bağımsızlığı kaynaktan okur).
      const text = a.publisher ? `${a.title}

[${a.publisher}${a.domain ? `, ${a.domain}` : ""}]` : a.title;
      await api.observations.create({ raw_content: text, source_url: a.url, observed_at: a.seen_at });
      setAdded((prev) => new Set(prev).add(a.url));
      toast("Gözlem olarak eklendi, Terfi Kuyruğu'nda bekliyor.", "success");
    } catch (err) {
      toast(errText(err, "Gözlem eklenemedi."), "error");
    }
  }
  if (!s.articles?.length) return <p className="text-text-secondary">Bu sorguyla haber bulunamadı ({s.window}).</p>;
  return (
    <div className="flex flex-col gap-2">
      <Plain>
        {s.window} içinde {count(s.distinct_sources)} ayrı kaynaktan {count(s.count)} haber. Gözleme eklediğin haber doğrulamaya girer.
      </Plain>
      <ul className="divide-y divide-line border-t border-line">
        {s.articles.slice(0, 40).map((a: any, i: number) => (
          <li key={`${i}-${a.url}`} className="flex items-start justify-between gap-4 py-2.5">
            <div className="min-w-0">
              <a href={a.url} target="_blank" rel="noopener noreferrer nofollow" className="hover:underline">
                {a.title}
              </a>
              <p className="text-[0.8125rem] text-text-tertiary">
                {[a.publisher, a.domain, a.source_country, a.language, fmtDate(a.seen_at)].filter(Boolean).join(", ")}
              </p>
            </div>
            <Button size="xs" variant="outline" disabled={added.has(a.url)} onClick={() => addObservation(a)}>
              {added.has(a.url) ? "Eklendi" : "Gözleme ekle"}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Wikidata({ s, onSuggest }: { s: S; onSuggest?: (kind: string, value: string) => void }) {
  if (!s.best) return <p className="text-text-secondary">Wikidata&apos;da eşleşen öğe yok.</p>;
  const facts = s.best.facts ?? {};
  const val = (k: string) =>
    (facts[k] ?? []).map((x: any) => (typeof x === "object" ? x.label ?? x.qid : String(x))).join(", ") || null;
  return (
    <div className="flex flex-col gap-3">
      <Plain>En yakın aday. Ad eşleşmesi kimlik değildir, doğru kurum olduğuna bak.</Plain>
      <Facts
        rows={[
          ["Öğe", <ExtLink key="q" href={s.best.url}>{`${s.best.label} (${s.best.qid})`}</ExtLink>],
          ["Açıklama", s.best.description],
          ["Tür", val("instance_of")],
          ["Ülke", val("country")],
          ["Merkez", val("headquarters")],
          ["Kuruluş", val("inception")],
          ["Ana kurum", val("parent_organization")],
          ["Sektör", val("industry")],
          ["Resmi site", val("official_website")],
          ["LEI", val("lei")],
          ["Çalışan", val("employees")],
          ["Diğer adlar", s.best.aliases?.length ? s.best.aliases.join(", ") : null],
        ]}
      />
      {s.suggested_selectors?.length > 0 && (
        <Section title="Önerilen seçiciler">
          <div className="flex flex-wrap gap-2">
            {s.suggested_selectors.map((sg: any, i: number) => (
              <Button key={`${i}-${sg.value}`} size="sm" variant="outline" onClick={() => onSuggest?.(sg.kind, sg.value)} disabled={!onSuggest}>
                <Mono>{sg.value}</Mono> değerini bağla
              </Button>
            ))}
          </div>
        </Section>
      )}
      {s.candidates?.length > 1 && (
        <Section title="Diğer adaylar">
          <ul className="flex flex-col gap-1 text-text-secondary">
            {s.candidates.slice(1).map((c: any) => (
              <li key={c.qid}>
                <Mono>{c.qid}</Mono> {c.label}{c.description ? `, ${c.description}` : ""}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

function Gleif({ s }: { s: S }) {
  return (
    <Table
      head={["Yasal ad", "LEI", "Yargı", "Adres", "Durum"]}
      rows={(s.records ?? []).map((r: any) => [
        r.legal_name,
        <ExtLink key="l" href={r.url}>{r.lei}</ExtLink>,
        r.jurisdiction,
        r.legal_address,
        [r.status, r.registration_status].filter(Boolean).join(", "),
      ])}
    />
  );
}

function Sanctions({ s }: { s: S }) {
  if ("listed" in s) {
    return s.listed ? (
      <div className="flex flex-col gap-2">
        <p className="font-medium text-priority-critical-text">Bu adres OFAC yaptırım listesinde ({s.currency}).</p>
        <Facts rows={[["Kayıt", s.entry?.name], ["Program", s.entry?.programs], ["Liste no", s.entry?.ent_num]]} />
      </div>
    ) : (
      <p className="text-text-secondary">Adres OFAC yaptırım listesinde geçmiyor (liste: {fmtDate(s.list_downloaded_at)}).</p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <p className={s.skipped ? "text-text-secondary" : "text-priority-medium-text"}>{s.caution}</p>
      {s.skipped ? null : s.match_count === 0 ? (
        <p className="text-text-secondary">OFAC yaptırım listesinde eşleşme yok (liste: {fmtDate(s.list_downloaded_at)}).</p>
      ) : (
        <Table
          head={["Benzerlik", "Listedeki ad", "Eşleşen", "Tür", "Program"]}
          rows={s.matches.map((m: any) => [
            fmtScore(m.score),
            m.name,
            m.matched_name,
            m.type,
            m.programs,
          ])}
        />
      )}
    </div>
  );
}

function Nominatim({ s }: { s: S }) {
  if (!s.found) return <p className="text-text-secondary">Bu koordinatta adres bulunamadı.</p>;
  return (
    <Facts
      rows={[
        ["Adres", s.display_name],
        ["Nesne", [s.category, s.type].filter(Boolean).join(", ")],
        ["OSM", s.osm_url ? <ExtLink key="o" href={s.osm_url}>{`${s.osm?.type}/${s.osm?.id}`}</ExtLink> : null],
        ["Atıf", <span key="a" className="text-[0.8125rem] text-text-tertiary">{s.attribution}</span>],
      ]}
    />
  );
}

function Adsb({ s }: { s: S }) {
  return (
    <div className="flex flex-col gap-2">
      <Plain>
        {s.radius_nm} deniz mili içinde {count(s.count)} uçak, {count(s.military_count)} tanesi askeri işaretli ({fmtDate(s.snapshot_at)}). {s.note}
      </Plain>
      <Table
        head={["ICAO", "Çağrı", "Tescil", "Tip", "İrtifa (ft)", "Hız"]}
        rows={(s.aircraft ?? []).slice(0, 60).map((a: any) => [
          <ExtLink key="h" href={`https://globe.adsbexchange.com/?icao=${a.hex}`}>{a.hex}</ExtLink>,
          <Mono key="f">{a.flight ?? "–"}</Mono>,
          a.registration,
          a.type,
          a.altitude_ft,
          a.ground_speed_kt != null ? `${Math.round(a.ground_speed_kt)} kt` : null,
        ])}
      />
    </div>
  );
}

function Ptr({ s }: { s: S }) {
  return <Facts rows={[["PTR", s.ptr?.length ? <Values key="p" items={s.ptr} /> : "kayıt yok"], ["Çözümleyici", s.resolver]]} />;
}

const VIEWS: Record<string, (p: { s: S; onSuggest?: (kind: string, value: string) => void }) => React.ReactNode> = {
  dns: Dns,
  ptr: Ptr,
  rdap: Rdap,
  crtsh: Crtsh,
  wayback: Wayback,
  internetdb: InternetDb,
  "ripestat-ip": RipeIp,
  "ripestat-asn": RipeAsn,
  urlscan: Urlscan,
  http: Http,
  kev: Kev,
  epss: Epss,
  nvd: Nvd,
  attack: Attack,
  gdelt: Gdelt,
  "gdelt-entity": Gdelt,
  news: Gdelt,
  "news-entity": Gdelt,
  "news-claim": Gdelt,
  wikidata: Wikidata,
  gleif: Gleif,
  sanctions: Sanctions,
  "sanctions-crypto": Sanctions,
  nominatim: Nominatim,
  adsb: Adsb,
};

export function RunSummary({ run, onSuggest }: { run: EnrichmentRun; onSuggest?: (kind: string, value: string) => void }) {
  if (run.status === "FAILED") {
    return <p className="text-priority-critical-text">{run.error}</p>;
  }
  if (!run.summary) return null;
  const View = VIEWS[run.module];
  if (!View) {
    return <pre className="untrusted max-h-64 overflow-auto p-3">{JSON.stringify(run.summary, null, 2)}</pre>;
  }
  return <View s={run.summary} onSuggest={onSuggest} />;
}

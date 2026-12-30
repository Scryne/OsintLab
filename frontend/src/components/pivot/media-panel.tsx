"use client";

/* eslint-disable @next/next/no-img-element --
 * Önizleme backend'in yeniden kodladığı yerel bir PNG; next/image yerel API adresini yapılandırmaya
 * eklemeyi gerektirir ve burada bir şey kazandırmaz. */

import Link from "next/link";
import { api, API_BASE } from "@/lib/api";
import { fileName } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { FactList } from "@/components/desk/page";
import { SelectorChip } from "@/components/pivot/selector-chip";
import { Button } from "@/components/ui/button";
import { Disclosure } from "@/components/ui/disclosure";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/state";

const IMAGE_EXT = /\.(jpe?g|png|webp|tiff?|gif|bmp|heic|heif)$/i;
export const isImagePath = (path: string | null | undefined) => !!path && IMAGE_EXT.test(path);

// Kanıt yereldir, adresle aranamaz: analist dosyayı seçtiği servise kendi yükler.
const REVERSE = [
  { name: "Google Lens", url: "https://lens.google.com/" },
  { name: "Yandex Görsel", url: "https://yandex.com/images/" },
  { name: "TinEye", url: "https://tineye.com/" },
  { name: "Bing", url: "https://www.bing.com/visualsearch" },
  { name: "Forensically (yerelde çalışır)", url: "https://29a.ch/photo-forensics/" },
];

const WARN = new Set(["AI_DECLARED", "EDITED", "MODIFIED_AFTER"]);
const mono = (v: unknown) => <span className="font-mono text-xs break-all">{String(v)}</span>;

export function MediaPanel({ evidenceId }: { evidenceId: string }) {
  return (
    <Disclosure label="Görsel analizi" className="open-wide">
      <Media evidenceId={evidenceId} />
    </Disclosure>
  );
}

function Media({ evidenceId }: { evidenceId: string }) {
  const { data, error, loading, reload } = useApi(() => api.evidence.media(evidenceId), [evidenceId]);
  if (loading && !data) return <Skeleton className="h-40 w-full" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  const a = data?.analysis;
  if (!a) return <p className="text-text-tertiary">Görsel henüz işlenmedi ya da dosya okunamadı.</p>;
  const embedded = [...Object.entries(a.text_chunks), ...Object.entries(a.xmp ?? {}).filter(([k]) => k !== "present").map(([k, v]) => [`XMP ${k}`, v] as [string, unknown])];

  return (
    <div className="grid gap-6 pb-2 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
      <img src={`${API_BASE}/evidence/${evidenceId}/preview`} alt="Kanıt görselinin önizlemesi" className="max-h-80 w-full border border-line object-contain" />
      <div className="flex min-w-0 flex-col gap-5">
        {a.flags.length > 0 && (
          <ul className="flex flex-col gap-1">
            {a.flags.map((f: { code: string; text: string }) => (
              <li key={f.code} className={WARN.has(f.code) ? "text-priority-medium-text" : "text-text-secondary"}>
                {f.text}
              </li>
            ))}
          </ul>
        )}
        <FactList
          items={[
            { label: "Biçim", value: `${a.image.format}, ${a.image.width}×${a.image.height}${a.image.frames > 1 ? `, ${a.image.frames} kare` : ""}` },
            { label: "Çekim (yerel saat)", value: a.taken_local || "bilgi yok" },
            { label: "Fark özeti (dHash)", value: mono(a.hashes.dhash) },
            { label: "Ortalama özeti (aHash)", value: mono(a.hashes.ahash) },
          ]}
        />
        {a.gps && (
          <section>
            <h4 className="field-label mb-2">Dosyadaki konum</h4>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[0.8125rem] text-text-secondary">
              <SelectorChip id={`coord:${a.gps.lat.toFixed(6)},${a.gps.lon.toFixed(6)}`} kind="coord" value={`${a.gps.lat.toFixed(6)},${a.gps.lon.toFixed(6)}`} />
              {a.gps.altitude_m != null && <span>irtifa {a.gps.altitude_m} m</span>}
              {a.gps.direction_deg != null && <span>kamera yönü {a.gps.direction_deg}°</span>}
              {a.gps.timestamp_utc && <span>{a.gps.timestamp_utc} UTC</span>}
              <Link href={`/tools?lat=${a.gps.lat}&lon=${a.gps.lon}${a.gps.timestamp_utc ? `&at=${encodeURIComponent(a.gps.timestamp_utc)}` : ""}#gunes`} className="link">
                Güneşin konumuyla karşılaştır
              </Link>
            </div>
          </section>
        )}
        {Object.keys(a.exif).length > 0 && (
          <section>
            <h4 className="field-label mb-1">Kamera bilgisi (EXIF)</h4>
            <FactList items={Object.entries(a.exif).map(([k, v]) => ({ label: k, value: mono(v) }))} />
          </section>
        )}
        {embedded.length > 0 && (
          <section className="untrusted rounded-md border border-line px-3 py-2">
            <h4 className="field-label mb-1">Dosyaya gömülü metin, güvenilmeyen veri</h4>
            <FactList items={embedded.map(([k, v]) => ({ label: k, value: mono(v) }))} />
          </section>
        )}
        {data.similar.length > 0 && (
          <section>
            <h4 className="field-label mb-1">Benzeyen kanıtlar</h4>
            <ul className="text-text-secondary">
              {data.similar.map((s: { evidence_id: string; file_path: string; distance: number }) => (
                <li key={s.evidence_id}>
                  <Link href={`/evidence?id=${encodeURIComponent(s.evidence_id)}`} className="link">
                    {fileName(s.file_path).replace(/^[0-9a-f]{16}-/, "")}
                  </Link>
                  , 64 noktadan {s.distance} tanesi farklı
                </li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <h4 className="field-label mb-1">Tersine görsel arama</h4>
          <p className="text-[0.8125rem] text-text-secondary">
            Dosyayı{" "}
            <a className="link" href={`${API_BASE}/evidence/${evidenceId}/file`}>
              indir
            </a>{" "}
            ve seçtiğin servise yükle. Yüklediğin görsel o servise gider.
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {REVERSE.map((r) => (
              <Button key={r.name} size="xs" variant="outline" nativeButton={false} render={<a href={r.url} target="_blank" rel="noopener noreferrer nofollow" />}>
                {r.name}
              </Button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

/** Ekrandaki sayı, tarih ve metin biçimleri tek yerden. */

const TR = "tr-TR";

export const fmtInt = (n: number | null | undefined) => (n == null ? "–" : n.toLocaleString(TR));

/** Güven puanı ve sinyal: her yerde iki basamak, virgüllü (0,45). */
export const fmtScore = (n: number | null | undefined, digits = 2) =>
  n == null ? "–" : n.toLocaleString(TR, { minimumFractionDigits: digits, maximumFractionDigits: digits });

/** İşaretli puan: hesap satırlarında (+0,28 / −0,15). */
export const fmtSigned = (n: number) => `${n < 0 ? "−" : "+"}${fmtScore(Math.abs(n))}`;

/** Yüzde: %4,2. Çok küçük değer sıfır gibi görünmesin. */
export function fmtPercent(ratio: number | null | undefined): string {
  if (ratio == null) return "–";
  const p = ratio * 100;
  if (p > 0 && p < 0.1) return "<%0,1";
  return `%${p.toLocaleString(TR, { maximumFractionDigits: p < 10 ? 1 : 0 })}`;
}

export function fmtDate(value: string | Date | null | undefined): string {
  if (!value) return "–";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  const thisYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString(TR, { day: "numeric", month: "short", ...(thisYear ? {} : { year: "numeric" }) });
}

export function fmtDateTime(value: string | Date | null | undefined): string {
  if (!value) return "–";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleString(TR, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function fmtRelative(value: string | Date | null | undefined, now = Date.now()): string {
  if (!value) return "–";
  const t = new Date(value).getTime();
  if (Number.isNaN(t)) return String(value);
  const s = Math.round((now - t) / 1000);
  const abs = Math.abs(s);
  const [n, unit] =
    abs < 60 ? [abs, "sn"] : abs < 3600 ? [Math.round(abs / 60), "dk"] : abs < 86_400 ? [Math.round(abs / 3600), "sa"] : [Math.round(abs / 86_400), "gün"];
  if (abs < 5) return "şimdi";
  if (n > 30 && unit === "gün") return fmtDate(value);
  return s >= 0 ? `${n} ${unit} önce` : `${n} ${unit} sonra`;
}

/** `datetime-local` alanının beklediği yerel biçim. */
export function toLocalInput(value: string | null | undefined): string {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function firstLine(text: string | null | undefined, max = 180): string {
  const line = (text ?? "").split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  if (!line) return "(boş kayıt)";
  return line.length > max ? `${line.slice(0, max).trimEnd()}…` : line;
}

/** İlk satırdan sonrası: başlığın altındaki gövde. */
export function restLines(text: string | null | undefined): string {
  const lines = (text ?? "").split("\n");
  const i = lines.findIndex((l) => l.trim());
  return i < 0 ? "" : lines.slice(i + 1).join("\n").trim();
}

/** Yolun dosya adı. Kasadaki kopyanın adı `<16hex>-<özgün ad>` olduğundan önek kırpılır. */
export const fileName = (path: string | null | undefined) => (path?.split(/[\\/]/).pop() ?? "").replace(/^[0-9a-f]{16}-(?=.)/, "");

export function hostOf(url: string | null | undefined): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Arama katlaması: "Istanbul", "İSTANBUL" ve "ıstanbul" aynı kayda gider. */
export function fold(text: string | null | undefined): string {
  return (text ?? "")
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i");
}

export function matches(query: string, ...fields: (string | null | undefined)[]): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = fields.map(fold).join(" ");
  return words.every((w) => hay.includes(w));
}

export const errText = (err: unknown, fallback: string) =>
  err instanceof Error && err.message ? err.message : fallback;

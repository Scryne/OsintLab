"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { errText } from "@/lib/format";
import { selectorHref, type SelectorDetect } from "@/lib/types-pivot";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/toast";

/** Bir değer yapıştır: türü tanınır, sayfası açılır; kayıtta yoksa önce eklenir. */
export function QuickPivot() {
  const router = useRouter();
  const toast = useToast();
  const [value, setValue] = useState("");
  const [result, setResult] = useState<{ for: string; det: SelectorDetect | null; failed?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const typed = value.trim();
  // Yazılan değer değiştiyse eski tanıma sonucu geçersizdir; yanlış kayda gidilmez.
  const now = result?.for === typed ? result : null;
  const det = now?.det ?? null;

  useEffect(() => {
    if (!typed) return;
    let alive = true;
    const t = setTimeout(() => {
      api.selectors.detect(typed).then(
        (d) => alive && setResult({ for: typed, det: d }),
        () => alive && setResult({ for: typed, det: null, failed: true })
      );
    }, 200);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [typed]);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    if (!typed || busy) return;
    setBusy(true);
    try {
      // Yapıştırıp hemen Enter'a basınca tanıma henüz dönmemiş olur; sonuç burada beklenir.
      const found = det ?? (await api.selectors.detect(typed));
      if (!found.id) {
        setResult({ for: typed, det: found });
        setBusy(false);
        return;
      }
      if (!found.exists) await api.selectors.create(typed);
      router.push(selectorHref(found.id));
    } catch (err) {
      toast(errText(err, "Seçici açılamadı."), "error");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={go}>
      <Label htmlFor="quick-pivot">Elindeki değeri yapıştır</Label>
      <div className="mt-1.5 flex gap-2">
        <Input id="quick-pivot" value={value} onChange={(e) => setValue(e.target.value)} placeholder="ornek.com, 203.0.113.7, CVE-2026-1234, AS13335" className="font-mono" autoComplete="off" spellCheck={false} />
        <Button type="submit" variant="outline" disabled={!typed || busy || (!!det && !det.id)}>
          {det?.exists === false ? "Ekle ve aç" : "Aç"}
        </Button>
      </div>
      <p className="mt-1.5 min-h-5 text-[0.8125rem] text-text-tertiary" aria-live="polite">
        {!typed && "Alan adı, IP, adres, özet, CVE, ATT&CK tekniği, ASN, kripto adresi ya da koordinat. hxxp ve [.] yazımı da okunur."}
        {typed && det?.kind && `${det.label} olarak tanındı, ${det.exists ? "kayıtta var" : "kayıtta yok"}: ${det.value}`}
        {typed && det && !det.kind && "Bu değerin türü tanınamadı."}
        {typed && now?.failed && "Değer sınanamadı, sunucu yanıt vermiyor."}
      </p>
    </form>
  );
}

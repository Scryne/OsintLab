"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { errText } from "@/lib/format";
import type { ChronoWindow, SunResult } from "@/lib/types-pivot";
import { Facts, Section } from "@/components/desk/page";
import { Table, Td, Th } from "@/components/desk/table";
import { Field } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";

const utc = (iso: string | null) => (iso ? iso.slice(11, 16) : "yok");
const num = (v: number, d = 1) => v.toLocaleString("tr-TR", { minimumFractionDigits: d, maximumFractionDigits: d });
/** "1,4" de "1.4" de geçerlidir; boş ya da sayı olmayan alan null. */
const parse = (v: string) => {
  const n = Number(v.trim().replace(",", "."));
  return v.trim() === "" || !Number.isFinite(n) ? null : n;
};

/** Güneşin konumu ve gölgeden saat bulma: bir fotoğrafın iddia edilen saatini sınar. Hesap yereldir. */
export function SunTool() {
  const params = useSearchParams();
  const toast = useToast();
  const at = params.get("at") ?? "";
  const [lat, setLat] = useState(params.get("lat") ?? "");
  const [lon, setLon] = useState(params.get("lon") ?? "");
  const [day, setDay] = useState(at ? at.slice(0, 10) : new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState(at ? at.slice(11, 16) : "12:00");
  const [dir, setDir] = useState("");
  const [ratio, setRatio] = useState("");
  const [sun, setSun] = useState<SunResult | null>(null);
  const [windows, setWindows] = useState<ChronoWindow[] | null>(null);

  const [latN, lonN, dirN, ratioN] = [lat, lon, dir, ratio].map(parse);
  const badLat = lat.trim() !== "" && (latN === null || Math.abs(latN) > 90);
  const badLon = lon.trim() !== "" && (lonN === null || Math.abs(lonN) > 180);
  const badDir = dir.trim() !== "" && (dirN === null || dirN < 0 || dirN > 360);
  const badRatio = ratio.trim() !== "" && (ratioN === null || ratioN <= 0);
  const placed = latN !== null && lonN !== null && !badLat && !badLon && !!day;

  async function compute(e: React.FormEvent) {
    e.preventDefault();
    if (!placed || !time) return;
    try {
      setSun(await api.sun(latN, lonN, { at: `${day}T${time}:00Z`, day }));
    } catch (err) {
      toast(errText(err, "Güneşin konumu hesaplanamadı."), "error");
    }
  }

  async function locate(e: React.FormEvent) {
    e.preventDefault();
    if (!placed || badDir || badRatio || (dirN === null && ratioN === null)) return;
    try {
      setWindows((await api.chronolocate({ lat: latN, lon: lonN, day, shadow_direction: dirN, length_ratio: ratioN })).windows);
    } catch (err) {
      toast(errText(err, "Saat aralığı hesaplanamadı."), "error");
    }
  }

  return (
    <Section id="gunes" title="Gölgeden saat" hint="Bir fotoğrafın söylenen saatte çekilip çekilmediğini gölgesinden sına. Hesap bu bilgisayarda yapılır, saatler UTC.">
      <form onSubmit={compute} className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
        <Field id="sun-lat" label="Enlem">
          <Input id="sun-lat" value={lat} onChange={(e) => setLat(e.target.value)} inputMode="decimal" placeholder="41,0082" aria-invalid={badLat} />
        </Field>
        <Field id="sun-lon" label="Boylam">
          <Input id="sun-lon" value={lon} onChange={(e) => setLon(e.target.value)} inputMode="decimal" placeholder="28,9784" aria-invalid={badLon} />
        </Field>
        <Field id="sun-day" label="Tarih">
          <Input id="sun-day" type="date" value={day} onChange={(e) => setDay(e.target.value)} />
        </Field>
        <Field id="sun-time" label="Saat (UTC)">
          <Input id="sun-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </Field>
        <Button type="submit" variant="outline" disabled={!placed || !time}>
          Güneşi hesapla
        </Button>
      </form>
      {(badLat || badLon) && <p className="mt-2 text-sm text-priority-critical-text">Enlem −90 ile 90, boylam −180 ile 180 arasında olmalı.</p>}
      {sun && (
        <Facts
          className="mt-5"
          items={[
            { label: "Güneşin yönü", value: `${num(sun.position.azimuth)}°` },
            { label: "Yüksekliği", value: `${num(sun.position.elevation)}°` },
            { label: "Gölgenin yönü", value: sun.shadow ? `${num(sun.shadow.direction)}°` : "güneş ufkun altında" },
            ...(sun.shadow ? [{ label: "Gölge boyu / nesne boyu", value: num(sun.shadow.length_ratio, 2) }] : []),
            { label: "Doğuş", value: utc(sun.day.sunrise_utc) },
            { label: "En yüksek an", value: `${utc(sun.day.solar_noon_utc)}, ${num(sun.day.max_elevation)}°` },
            { label: "Batış", value: utc(sun.day.sunset_utc) },
          ]}
        />
      )}
      <form onSubmit={locate} className="mt-6 grid items-end gap-3 border-t border-line pt-5 sm:grid-cols-2 lg:grid-cols-[repeat(2,minmax(0,16rem))_auto]">
        <Field id="sun-dir" label="Ölçülen gölge yönü (kuzeyden derece)">
          <Input id="sun-dir" value={dir} onChange={(e) => setDir(e.target.value)} inputMode="decimal" placeholder="315" aria-invalid={badDir} />
        </Field>
        <Field id="sun-ratio" label="Gölge boyu / nesne boyu">
          <Input id="sun-ratio" value={ratio} onChange={(e) => setRatio(e.target.value)} inputMode="decimal" placeholder="1,4" aria-invalid={badRatio} />
        </Field>
        <Button type="submit" variant="outline" className="justify-self-start" disabled={!placed || badDir || badRatio || (dirN === null && ratioN === null)}>
          Saati bul
        </Button>
      </form>
      {(badDir || badRatio) && <p className="mt-2 text-sm text-priority-critical-text">Yön 0 ile 360 arasında, oran sıfırdan büyük olmalı.</p>}
      {windows?.length === 0 && <p className="mt-4 text-text-secondary">O gün hiçbir saatte böyle bir gölge oluşmuyor. Ölçümü ya da tarihi kontrol et.</p>}
      {windows && windows.length > 0 && (
        <Table caption="Bu gölgenin oluştuğu saat aralıkları" className="mt-4">
          <thead>
            <tr>
              <Th>Aralık (UTC)</Th>
              <Th num>En uygun an</Th>
              <Th num>Güneşin yönü</Th>
              <Th num>Yüksekliği</Th>
              <Th num>Gölgenin yönü</Th>
              <Th num>Boy oranı</Th>
            </tr>
          </thead>
          <tbody>
            {windows.map((w) => (
              <tr key={w.best_utc}>
                <Td className="tabular-nums">
                  {utc(w.from_utc)}–{utc(w.to_utc)}
                </Td>
                <Td ad="En uygun an" num>{utc(w.best_utc)}</Td>
                <Td ad="Güneşin yönü" num>{num(w.sun.azimuth, 0)}°</Td>
                <Td ad="Yüksekliği" num>{num(w.sun.elevation, 0)}°</Td>
                <Td ad="Gölgenin yönü" num>{num(w.shadow.direction, 0)}°</Td>
                <Td ad="Boy oranı" num>{num(w.shadow.length_ratio, 2)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Section>
  );
}

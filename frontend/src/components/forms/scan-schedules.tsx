"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { errText, fmtDateTime, fmtInt, fmtRelative } from "@/lib/format";
import type { ScanSchedule } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { Section } from "@/components/desk/page";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { SourcePicker } from "@/components/forms/pickers";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export type CollectorMode = "rss" | "web" | "telegram";
export const MODE_LABEL: Record<CollectorMode, string> = { rss: "RSS beslemesi", web: "Tek web sayfası", telegram: "Telegram kanalı (herkese açık)" };
const MODE_SHORT: Record<string, string> = { rss: "RSS", web: "web sayfası", telegram: "Telegram" };

/** Bir haber beslemesi borsa ekranı değil: varsayılan 3 saat, yayıncıya da kaba olmayan aralık. */
const INTERVALS: Record<string, string> = {
  "30": "30 dakikada bir",
  "60": "Saatte bir",
  "180": "3 saatte bir",
  "360": "6 saatte bir",
  "720": "12 saatte bir",
  "1440": "Günde bir",
};

function intervalLabel(minutes: number): string {
  if (INTERVALS[minutes]) return INTERVALS[minutes].toLocaleLowerCase("tr");
  if (minutes < 60) return `${minutes} dakikada bir`;
  const hours = minutes / 60;
  return hours < 24 ? `${fmtInt(Math.round(hours * 10) / 10)} saatte bir` : `${fmtInt(Math.round(hours / 2.4) / 10)} günde bir`;
}

export function ModeSelect({ id, value, onChange }: { id: string; value: CollectorMode; onChange: (m: CollectorMode) => void }) {
  return (
    <Select value={value} items={MODE_LABEL} onValueChange={(v) => v && onChange(v as CollectorMode)}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {(Object.keys(MODE_LABEL) as CollectorMode[]).map((m) => (
          <SelectItem key={m} value={m}>
            {MODE_LABEL[m]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Bütün taramalar ya da tek kaynağınkiler; ikisi aynı satırı gösterir. */
export function ScanScheduleList({ sourceId, emptyText }: { sourceId?: string; emptyText?: string }) {
  const state = useApi(() => api.collectors.schedules(), []);
  return <ScheduleRows {...state} schedules={sourceId ? state.data?.filter((s) => s.source_id === sourceId) : state.data} emptyText={emptyText} />;
}

export function ScanSchedules() {
  const state = useApi(() => api.collectors.schedules(), [], { pollMs: 60_000 });
  const failing = state.data?.filter((s) => s.active && s.last_status === "ERROR").length ?? 0;
  return (
    <Section
      title="Zamanlanmış taramalar"
      count={state.data?.length}
      hint={failing ? `${failing} tarama son denemesinde başarısız oldu. Nedenleri satırlarında yazıyor.` : "Uygulama açıkken arka planda çalışır; yeni içerik kuyruğa, izlenen kaynaklarınki Gelen Kutusu'na da düşer."}
      aside={
        <FormDialog trigger={<Button size="sm">Tarama kur</Button>} title="Zamanlanmış tarama" description="Kaynağın beslemesine düzenli aralıklarla bakar, yeni öğeleri gözlem olarak ekler.">
          <ScheduleForm onCreated={state.reload} />
        </FormDialog>
      }
    >
      <ScheduleRows {...state} schedules={state.data} />
    </Section>
  );
}

function ScheduleRows({
  schedules,
  data,
  error,
  loading,
  reload,
  emptyText = "Bir kaynağı düzenli taramaya alırsan yeni içerik için elle çekmene gerek kalmaz.",
}: {
  schedules: ScanSchedule[] | null | undefined;
  data: ScanSchedule[] | null;
  error: Error | null;
  loading: boolean;
  reload: () => void;
  emptyText?: string;
}) {
  if (loading && !data) return <SkeletonRows count={3} />;
  return (
    <>
      {error && <ErrorState error={error} onRetry={reload} />}
      {schedules?.length === 0 && <EmptyState title="Zamanlanmış tarama yok" description={emptyText} />}
      <ul className="divide-y divide-line">
        {schedules?.map((s) => (
          <ScheduleRow key={s.id} schedule={s} onChanged={reload} />
        ))}
      </ul>
    </>
  );
}

function ScheduleRow({ schedule: s, onChanged }: { schedule: ScanSchedule; onChanged: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState<"run" | "toggle" | null>(null);
  const failing = s.last_status === "ERROR";
  const name = s.label || s.source_name || "Adsız tarama";

  async function run() {
    setBusy("run");
    try {
      const res = await api.collectors.runSchedule(s.id);
      // Tarama hatası HTTP hatası olarak gelmez, koşunun kaydında durur.
      if (res.status === "ERROR") toast(res.error ?? "Tarama başarısız oldu.", "error");
      else toast(res.observations_created ? `${name}: ${fmtInt(res.observations_created)} yeni gözlem kuyrukta.` : `${name}: yeni içerik yok.`, "success");
      onChanged();
    } catch (err) {
      toast(errText(err, "Tarama başlatılamadı."), "error");
    } finally {
      setBusy(null);
    }
  }

  async function toggle() {
    setBusy("toggle");
    try {
      await api.collectors.updateSchedule(s.id, { active: !s.active });
      toast(s.active ? `${name} duraklatıldı.` : `${name} yeniden çalışıyor.`, "success");
      onChanged();
    } catch (err) {
      toast(errText(err, "Tarama güncellenemedi."), "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <li className="py-4">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-80">
          <p className="font-medium">
            {name}
            <span className="ml-3 text-sm font-normal text-text-secondary">
              {MODE_SHORT[s.mode] ?? s.mode}, {intervalLabel(s.interval_minutes)}
            </span>
          </p>
          <p className="mt-0.5 font-mono text-xs break-all text-text-tertiary">{s.url}</p>
          <Bekleyis schedule={s} />
          <p className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-sm text-text-secondary tabular-nums">
            {s.last_run_at ? (
              <span title={fmtDateTime(s.last_run_at)}>
                Son tarama {fmtRelative(s.last_run_at)}
                {s.last_status === "OK" && `, ${s.last_new_count ? `${fmtInt(s.last_new_count)} yeni gözlem` : "yeni içerik yoktu"}`}
              </span>
            ) : (
              <span>Henüz çalışmadı</span>
            )}
            {!s.active ? <span>Duraklatıldı</span> : s.next_run_at && <span title={fmtDateTime(s.next_run_at)}>{new Date(s.next_run_at) < new Date() ? "Sırası geldi" : `Sıradaki ${fmtRelative(s.next_run_at)}`}</span>}
            {s.active && !s.monitored && <span className="text-text-tertiary">kaynak izlenmiyor, bildirim düşmez</span>}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" disabled={!!busy} onClick={run}>
            {busy === "run" ? "Taranıyor…" : "Şimdi tara"}
          </Button>
          <Button size="sm" variant="outline" disabled={!!busy} onClick={toggle}>
            {s.active ? "Duraklat" : "Sürdür"}
          </Button>
          <ConfirmButton
            confirmLabel="Bu tarama silinecek, topladığı gözlemler kalacak."
            confirmAction="Taramayı kaldır"
            onConfirm={async () => {
              await api.collectors.deleteSchedule(s.id);
              toast(`${name} taraması kaldırıldı.`, "success");
              onChanged();
            }}
          >
            Kaldır
          </ConfirmButton>
        </div>
      </div>
      {failing && s.last_error && (
        <p className="mt-3 max-w-prose rounded-lg bg-priority-high/15 px-4 py-3 leading-relaxed text-pretty text-text-secondary">
          {s.last_error}
          {s.consecutive_failures > 1 && ` ${fmtInt(s.consecutive_failures)} deneme üst üste başarısız, aralık kendiliğinden uzatıldı.`}
        </p>
      )}
    </li>
  );
}

/** Son taramadan sıradakine geçen süre. Hiç çalışmamış ya da duraklatılmış taramada yatak boştur. */
function Bekleyis({ schedule: s }: { schedule: ScanSchedule }) {
  const [now] = useState(() => Date.now());
  const from = s.active && s.last_run_at ? new Date(s.last_run_at).getTime() : null;
  const to = s.next_run_at ? new Date(s.next_run_at).getTime() : null;
  const part = from && to && to > from ? Math.min(1, Math.max(0.02, (now - from) / (to - from))) : 0;
  return (
    <span aria-hidden className={cn("mt-2 block h-1.5 max-w-md overflow-hidden rounded-full", s.active ? "bg-[#0000003d]" : "border border-dashed border-line-strong")}>
      <span className={cn("block h-full rounded-full", s.last_status === "ERROR" ? "bg-karsi" : "bg-yatak")} style={{ width: `${part * 100}%` }} />
    </span>
  );
}

function ScheduleForm({ onCreated }: { onCreated: () => void }) {
  const toast = useToast();
  const { data: sources } = useApi(() => api.sources.list(), []);
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [url, setUrl] = useState("");
  const [mode, setMode] = useState<CollectorMode>("rss");
  const [interval, setInterval] = useState("180");
  const [itemLimit, setItemLimit] = useState("20");
  const [sinceDays, setSinceDays] = useState("7");
  const [watch, setWatch] = useState(true);
  const own = sources?.find((s) => s.id === sourceId)?.url;

  return (
    <DialogForm
      submitLabel="Taramayı kur"
      busyLabel="Kuruluyor…"
      ready={!!sourceId && (!!url.trim() || !!own)}
      onSubmit={async () => {
        await api.collectors.createSchedule({
          source_id: sourceId as string,
          url: url.trim() || null,
          mode,
          interval_minutes: Number(interval),
          item_limit: Number(itemLimit) || 20,
          since_days: sinceDays.trim() ? Number(sinceDays) : null,
          watch,
        });
        toast("Tarama kuruldu, ilk tarama birkaç dakika içinde.", "success");
        onCreated();
      }}
    >
      <Field id="tarama-kaynak" label="Kaynak">
        <SourcePicker id="tarama-kaynak" value={sourceId} onChange={setSourceId} />
      </Field>
      <Field id="tarama-adres" label="Besleme adresi" optional={!!own} hint="Besleme adresi çoğu sitede /feed/ ya da /rss ile biter. Sunucu adı izin listesinde olmalı.">
        <Input id="tarama-adres" value={url} onChange={(e) => setUrl(e.target.value)} placeholder={own ? `${own} (kaynağın adresi)` : "https://…/feed/"} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="tarama-tur" label="Ne taranacak?">
          <ModeSelect id="tarama-tur" value={mode} onChange={setMode} />
        </Field>
        <Field id="tarama-siklik" label="Ne sıklıkla?">
          <Select value={interval} items={INTERVALS} onValueChange={(v) => v && setInterval(v)}>
            <SelectTrigger id="tarama-siklik" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(INTERVALS)
                .sort(([a], [b]) => Number(a) - Number(b))
                .map(([v, label]) => (
                  <SelectItem key={v} value={v}>
                    {label}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </Field>
        {mode !== "web" && (
          <>
            <Field id="tarama-sinir" label="Tek seferde en çok">
              <Input id="tarama-sinir" type="number" min={1} max={500} value={itemLimit} onChange={(e) => setItemLimit(e.target.value)} />
            </Field>
            <Field id="tarama-gun" label="Son kaç gün" optional>
              <Input id="tarama-gun" type="number" min={1} value={sinceDays} onChange={(e) => setSinceDays(e.target.value)} placeholder="hepsi" />
            </Field>
          </>
        )}
      </div>
      <label className="flex items-start gap-3">
        <Checkbox checked={watch} onCheckedChange={setWatch} aria-label="Kaynağı izle" className="mt-0.5" />
        <span>
          Kaynağı izle
          <span className="block text-sm text-text-tertiary">Kapalıysa tarama yine çalışır ama Gelen Kutusu&apos;na bildirim düşmez.</span>
        </span>
      </label>
    </DialogForm>
  );
}

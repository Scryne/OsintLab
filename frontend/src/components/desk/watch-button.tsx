"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { errText } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

type WatchTarget = "Entity" | "Source" | "Selector";

/** Bir kaydı izlemeye alır; değişiklikleri Gelen Kutusu'na düşer. */
export function useWatch(targetType: WatchTarget, targetId: string) {
  const { data, error, reload } = useApi(() => api.monitors.list(true), [targetType, targetId]);
  const monitor = data?.find((m) => m.target_type === targetType && m.target_id === targetId) ?? null;
  return { monitor, known: !!data, error, reload };
}

export function WatchButton({
  watch,
  targetType,
  targetId,
  onStarted,
}: {
  watch: ReturnType<typeof useWatch>;
  targetType: WatchTarget;
  targetId: string;
  /** İzleme kurulunca bir kez çalışır (seçicide ilk karşılaştırma noktasını alır). */
  onStarted?: () => Promise<unknown>;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const { monitor, known, error, reload } = watch;

  async function toggle() {
    setBusy(true);
    try {
      if (monitor) {
        await api.monitors.delete(monitor.id);
        toast("İzleme kapatıldı. Yeni değişiklikler Gelen Kutusu'na düşmez.");
      } else {
        await api.monitors.create({ target_type: targetType, target_id: targetId });
        toast("İzleniyor. Değişiklikler Gelen Kutusu'na düşecek.", "success");
        await onStarted?.().catch((err) => toast(`İzleme kuruldu ama ilk denetim yapılamadı: ${errText(err, "servis yanıt vermedi")}`, "error"));
      }
    } catch (err) {
      toast(errText(err, "İzleme değiştirilemedi."), "error");
    } finally {
      reload();
      setBusy(false);
    }
  }

  if (error && !known) {
    return (
      <Button size="sm" variant="outline" onClick={reload} title={error.message}>
        İzleme okunamadı, yeniden dene
      </Button>
    );
  }
  return (
    <Button size="sm" variant={monitor ? "secondary" : "outline"} aria-pressed={!!monitor} disabled={busy || !known} onClick={toggle}>
      {monitor ? "İzleniyor" : "İzle"}
    </Button>
  );
}

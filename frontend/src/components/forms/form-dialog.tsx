"use client";

import { createContext, useContext, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { errText } from "@/lib/format";
import { cn } from "@/lib/utils";

const CloseContext = createContext<() => void>(() => {});

/** Tek işlik form diyaloğu. Gövde yalnız açıkken yaşar: kapanınca yazılanlar sıfırlanır, kapalıyken
 * veri çekilmez. Dışarı tıklamak kapatmaz, yazılan metin yanlış bir tıklamayla kaybolmasın. */
export function FormDialog({
  trigger,
  title,
  description,
  wide = false,
  onClosed,
  children,
}: {
  /** Düğmenin kendisi; `<Button size="sm">` gibi. */
  trigger: React.ReactElement;
  title: string;
  description: React.ReactNode;
  wide?: boolean;
  onClosed?: () => void;
  children: React.ReactNode;
}) {
  const [open, setOpenState] = useState(false);
  function setOpen(next: boolean) {
    setOpenState(next);
    if (!next) onClosed?.();
  }
  return (
    <Dialog open={open} onOpenChange={setOpen} disablePointerDismissal>
      <DialogTrigger render={trigger} />
      <DialogContent className={wide ? "sm:max-w-xl" : undefined}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <CloseContext.Provider value={() => setOpen(false)}>{children}</CloseContext.Provider>
      </DialogContent>
    </Dialog>
  );
}

/** Diyaloğun formu: Enter gönderir, hata alanın yanında kalır, başarıda diyalog kapanır.
 * `onSubmit` `false` dönerse açık kalır (sonucu diyaloğun içinde gösteren işler). */
export function DialogForm({
  submitLabel,
  busyLabel = "Kaydediliyor…",
  ready = true,
  onSubmit,
  children,
}: {
  submitLabel: string;
  busyLabel?: string;
  ready?: boolean;
  onSubmit: () => Promise<void | false>;
  children: React.ReactNode;
}) {
  const close = useContext(CloseContext);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      if ((await onSubmit()) !== false) close();
    } catch (err) {
      setError(errText(err, "İşlem tamamlanamadı."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-5">
      <div className="flex flex-col gap-4">{children}</div>
      {error && (
        <p role="alert" className="leading-relaxed text-priority-critical-text">
          {error}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={close}>
          Vazgeç
        </Button>
        <Button type="submit" disabled={busy || !ready}>
          {busy ? busyLabel : submitLabel}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function Field({
  id,
  label,
  optional = false,
  hint,
  className,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1.5", className)}>
      <Label htmlFor={id}>
        {label}
        {optional && <span className="ml-1.5 font-normal text-text-tertiary">isteğe bağlı</span>}
      </Label>
      {children}
      {hint && <p className="text-[0.8125rem] leading-relaxed text-pretty text-text-tertiary">{hint}</p>}
    </div>
  );
}

/** Bir eylemin sonucunu, onaylamadan önce söyleyen satır. */
export function Consequence({ children }: { children: React.ReactNode }) {
  return <p className="border-l-2 border-line-strong pl-3 leading-relaxed text-pretty text-text-secondary">{children}</p>;
}

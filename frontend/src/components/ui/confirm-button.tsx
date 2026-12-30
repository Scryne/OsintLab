"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

/** Geri dönüşü arayüzde olmayan eylemler için iki adımlı düğme.
 *
 * Süre sınırı yoktur (WCAG 2.2.1); Escape ya da dışarı tıklama vazgeçer. Odak onay düğmesine geçer,
 * vazgeçilince tetikleyiciye döner; değişim `role="alert"` ile duyurulur. `confirmAction` eylemi
 * tekrar eder ("Bağlantıyı kaldır"). `onConfirm` reddedilirse hata burada bildirilir. */
export function ConfirmButton({
  onConfirm,
  children,
  confirmLabel = "Bu işlem geri alınamaz.",
  confirmAction = "Onayla",
  className,
  size = "sm",
  variant = "outline",
  disabled,
  "aria-label": ariaLabel,
}: {
  onConfirm: () => void | Promise<void>;
  children: React.ReactNode;
  confirmLabel?: string;
  /** Onay düğmesinin metni — eylemi tekrar etmeli. */
  confirmAction?: string;
  className?: string;
  size?: "default" | "sm" | "xs" | "icon" | "icon-sm" | "icon-xs";
  variant?: "outline" | "ghost" | "secondary";
  disabled?: boolean;
  "aria-label"?: string;
}) {
  const toast = useToast();
  const [armed, setArmed] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  // Vazgeçildiğinde odağı tetikleyiciye geri vermek için: tetikleyici o anda henüz
  // render edilmemiş olduğundan bayrakla bir sonraki render'a bırakılıyor.
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (armed) {
      confirmRef.current?.focus();
      return;
    }
    if (restoreFocus.current) {
      restoreFocus.current = false;
      triggerRef.current?.focus();
    }
  }, [armed]);

  function disarm(restore = true) {
    restoreFocus.current = restore;
    setArmed(false);
  }

  useEffect(() => {
    if (!armed) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") disarm();
    }
    function onPointer(e: PointerEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) disarm(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [armed]);

  if (armed) {
    return (
      <div ref={wrapRef} role="alert" className="inline-flex flex-wrap items-center gap-1.5">
        <span className="text-[0.8125rem] text-text-secondary">{confirmLabel}</span>
        <Button
          ref={confirmRef}
          size={size}
          variant="destructive"
          onClick={() => {
            restoreFocus.current = false;
            setArmed(false);
            Promise.resolve()
              .then(onConfirm)
              .catch((err) => toast(err instanceof Error ? err.message : "İşlem başarısız", "error"));
          }}
        >
          {confirmAction}
        </Button>
        <Button size={size} variant="ghost" onClick={() => disarm()}>
          Vazgeç
        </Button>
      </div>
    );
  }

  return (
    <Button
      ref={triggerRef}
      size={size}
      variant={variant}
      className={cn(className)}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => setArmed(true)}
    >
      {children}
    </Button>
  );
}

"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { AlertCircle, Check, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastVariant = "default" | "success" | "error";
type ToastAction = { label: string; onClick: () => void | Promise<void> };
type Toast = (message: string, variant?: ToastVariant, options?: { action?: ToastAction }) => void;

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
  action?: ToastAction;
  count: number;
}

const ToastContext = createContext<Toast | null>(null);

const ICON = { default: Info, success: Check, error: AlertCircle };

/** Bildirimin ekranda kalma süresi. Hata kendiliğinden kapanmaz: okunmadan kaybolan hata, hiç
 * gösterilmemiş hatadır. Geri alma sunan bildirim karar vermeye yetecek kadar durur. */
function lifetime(item: ToastItem): number | null {
  if (item.variant === "error") return null;
  return item.action ? 10_000 : Math.max(4_000, item.message.length * 70);
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((prev) => prev.filter((t) => t.id !== id)), []);

  const toast = useCallback<Toast>((message, variant = "default", options) => {
    const id = nextId.current++;
    setToasts((prev) => {
      // Aynı hata art arda gelirse yığılmaz, sayacı artar.
      const last = prev.at(-1);
      if (last && last.message === message && last.variant === variant && !options?.action) {
        return [...prev.slice(0, -1), { ...last, id, count: last.count + 1 }];
      }
      return [...prev.slice(-3), { id, message, variant, action: options?.action, count: 1 }];
    });
  }, []);

  return (
    <ToastContext.Provider value={toast}>
      {children}
      {/* `aria-live`: açık diyalog bu bölgeyi gizlemez, "Geri al" ekran okuyucuya ve klavyeye açık kalır.
       * Karar düğmelerini örtmez: eylem çubuğu olan sayfada ve telefondaki diyalogda onun üstünde durur. */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-100 max-lg:mb-16 max-lg:[body:has([role=dialog][data-open])_&]:mb-30 lg:[body:has([data-eylem])_&]:mb-20 flex flex-col items-end gap-2 sm:left-auto sm:w-96">
        {toasts.map((t) => (
          <ToastRow key={t.id} item={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

function ToastRow({ item, onDismiss }: { item: ToastItem; onDismiss: (id: number) => void }) {
  const [held, setHeld] = useState(false);
  const Icon = ICON[item.variant];

  useEffect(() => {
    const ms = lifetime(item);
    if (ms === null || held) return;
    const t = setTimeout(() => onDismiss(item.id), ms);
    return () => clearTimeout(t);
  }, [item, held, onDismiss]);

  return (
    <div
      role={item.variant === "error" ? "alert" : undefined}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
      className="pointer-events-auto flex w-full items-start gap-2.5 rounded-xl cam-acilan py-2.5 pr-2 pl-3 text-base shadow-xl shadow-black/50 animate-in fade-in slide-in-from-bottom-2"
    >
      <Icon
        aria-hidden
        className={cn("mt-0.5 size-4 shrink-0", item.variant === "error" ? "text-priority-critical-text" : "text-text-secondary")}
      />
      <span className="min-w-0 flex-1 wrap-anywhere">
        {item.message}
        {item.count > 1 && <span className="ml-1.5 text-text-tertiary tabular-nums">×{item.count}</span>}
      </span>
      {item.action && (
        <button
          type="button"
          className="link shrink-0 px-1 font-medium"
          onClick={() => {
            onDismiss(item.id);
            void item.action?.onClick();
          }}
        >
          {item.action.label}
        </button>
      )}
      <button
        type="button"
        aria-label="Bildirimi kapat"
        onClick={() => onDismiss(item.id)}
        className="-my-0.5 flex size-6 shrink-0 items-center justify-center rounded-sm text-text-tertiary hover:text-foreground"
      >
        <X aria-hidden className="size-3.5" />
      </button>
    </div>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast yalnızca ToastProvider içinde kullanılabilir");
  return ctx;
}

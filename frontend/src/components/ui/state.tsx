import { AlertTriangle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api";

export function LoadingState({ label = "Yükleniyor…" }: { label?: string }) {
  return (
    // `role="status"` olmadan ekran okuyucu bekleyişi hiç duyurmuyordu: metin ekrana
    // sessizce giriyordu. Bölüm-içi yüklemeler için; tam sayfa bekleyişte SkeletonDetail.
    <div role="status" className="flex items-center gap-2 py-8 text-base text-text-secondary">
      <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
      {label}
    </div>
  );
}

/** Hata mesajı ne→neden→nasıl sırasını izler.
 *
 * Önceden başlık "Bir şeyler ters gitti" idi ve altında ham `error.message` duruyordu:
 * yani sadece "neden"in yarısı vardı, "ne" belirsizdi ve "nasıl" hiç yoktu. Backend
 * ayakta değilken en sık görülen hâli bir `fetch` hatasıdır ve kullanıcıya söylenmesi
 * gereken şey "sunucuya ulaşılamadı, `start.ps1` çalışıyor mu" — ham mesaj bunu söylemez.
 *
 * `title` verilmezse mesajın şeklinden çıkarılır. Suçu kullanıcıya yüklemez. */
function explain(message: string, status?: number): { title: string; hint?: string } {
  if (status === 0) {
    return {
      title: "Sunucuya ulaşılamadı",
      hint: "Backend çalışmıyor olabilir. start.ps1 ile başlatıp tekrar dene.",
    };
  }
  // Durum kodu `ApiError`dan okunuyor. Önceden mesajda "404" aranıyordu, ama mesaj FastAPI'nin
  // `detail`i ("Entity not found") — kod hiç geçmediği için bu dallar hiç çalışmıyordu.
  if (status === 404) return { title: "Kayıt bulunamadı", hint: "Silinmiş ya da bağlantı eski olabilir." };
  if (status === 409) return { title: "Bu işlem yapılamadı", hint: "Kayıt şu anki durumunda buna izin vermiyor; ayrıntı aşağıda." };
  if (status === 422) return { title: "Gönderilen bilgi geçersiz", hint: "Alanları kontrol edip tekrar dene." };
  if (status !== undefined && status >= 500) {
    return { title: "Sunucu isteği tamamlayamadı", hint: "Birkaç saniye sonra tekrar dene." };
  }
  return { title: "İstek tamamlanamadı" };
}

export function ErrorState({
  error,
  message: messageProp,
  onRetry,
  title,
}: {
  error?: Error | null;
  message?: string;
  onRetry?: () => void;
  title?: string;
}) {
  const message = error?.message ?? messageProp ?? "";
  const guess = explain(message, error instanceof ApiError ? error.status : undefined);
  return (
    <div
      role="alert"
      className="flex max-w-2xl flex-col items-start gap-2 rounded-xl bg-priority-critical/15 px-5 py-4 text-base"
    >
      <div className="flex items-center gap-2 text-priority-critical-text">
        <AlertTriangle aria-hidden className="h-4 w-4" />
        <span className="font-medium text-balance">{title ?? guess.title}</span>
      </div>
      {guess.hint && <p className="text-pretty text-text-secondary">{guess.hint}</p>}
      {/* Ham mesaj atılmıyor — teşhis için gerekiyor, ama artık ikincil. */}
      {message && message !== guess.title && <p className="font-mono text-xs wrap-anywhere text-text-tertiary">{message}</p>}
      {onRetry && (
        <Button size="sm" variant="outline" onClick={onRetry}>
          Tekrar dene
        </Button>
      )}
    </div>
  );
}

/** Boş durum. `action` opsiyoneldir ama gerçekten bir sonraki adım varsa verilmelidir —
 * "hiçbir şey yok" demek kullanıcıyı çıkmazda bırakır; boş bir ekranın işi, oraya nasıl
 * içerik geleceğini söylemektir. Her boş duruma zorla buton koymak da doğru değil:
 * sonraki adım başka bir sayfadaysa ya da filtreyi kaldırmaksa, onu açıklamada söyle. */
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex max-w-xl flex-col items-start gap-1.5 py-8 text-base">
      <p className="section-title text-balance">{title}</p>
      {description && <p className="text-pretty text-text-secondary">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

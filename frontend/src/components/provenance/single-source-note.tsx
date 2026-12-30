import { cn } from "@/lib/utils";

/** Tek kaynaklı iddianın 0,45 eşiğinin altında kalması formülün sonucudur, arıza değil: kaynağın
 * ağırlığı 0,40'tır, yani kusursuz bir kaynak bile tek başına eşiği geçemez. */
export function SingleSourceNote({ className }: { className?: string }) {
  return (
    <p className={cn("max-w-prose text-[0.8125rem] leading-relaxed text-pretty text-text-secondary", className)}>
      <span className="font-medium text-foreground">Tek kaynaklı iddia “Bildirildi” durumuyla başlar; bu beklenen sonuç.</span> Kaynak tek başına en çok
      0,40 puan verir. Eşiği (0,45) geçmesi için ikinci, bağımsız bir kaynağın aynı şeyi söylemesi ya da bir kanıt dosyası gerekir.
    </p>
  );
}

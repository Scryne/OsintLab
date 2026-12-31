import { cn } from "@/lib/utils";

/** Yoğun kayıt tablosu. Dar ekranda sayfa değil tablo kayar. Sayı sütunu `num` ile sağa yaslanır. */
export function Table({ caption, children, className }: { caption: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-x-auto", className)}>
      <table className="w-full text-base">
        <caption className="sr-only">{caption}</caption>
        {children}
      </table>
    </div>
  );
}

export function Th({ children, num, className, ...props }: React.ComponentProps<"th"> & { num?: boolean }) {
  return (
    <th scope="col" className={cn("field-label border-b border-line px-3 pt-1 pb-2.5 whitespace-nowrap first:pl-0 last:pr-0", num ? "text-right" : "text-left", className)} {...props}>
      {children}
    </th>
  );
}

export function Td({ children, num, className, ...props }: React.ComponentProps<"td"> & { num?: boolean }) {
  return (
    <td className={cn("border-b border-line px-3 py-3 align-top first:pl-0 last:pr-0", num && "text-right whitespace-nowrap tabular-nums", className)} {...props}>
      {children}
    </td>
  );
}

/** Hücre altı küçük oran çubuğu: sütunun en büyüğüne göre. */
export function CellBar({ value, max, className }: { value: number; max: number; className?: string }) {
  return (
    <span aria-hidden className="mt-1 ml-auto block h-1 w-16 overflow-hidden rounded-full bg-[#ffffff1a]">
      <span className={cn("block h-full rounded-full bg-text-tertiary", className)} style={{ width: `${max && value ? Math.max(3, (value / max) * 100) : 0}%` }} />
    </span>
  );
}

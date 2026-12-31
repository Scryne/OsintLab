import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-sm bg-[#ffffff14]", className)} />;
}

/** Satır listesi yer tutucusu: gerçek satırın biçiminde (başlık + künye), ince çizgiyle ayrık. */
export function SkeletonRows({ count = 6, className }: { count?: number; className?: string }) {
  return (
    <div role="status" aria-label="Yükleniyor" className={cn("flex flex-col", className)}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center gap-4 py-3">
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className={i % 3 === 0 ? "h-3.5 w-4/5" : i % 3 === 1 ? "h-3.5 w-3/5" : "h-3.5 w-2/3"} />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="h-3.5 w-12" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonDetail({ className }: { className?: string }) {
  return (
    <div role="status" aria-label="Yükleniyor" className={cn("flex flex-col gap-8 px-4 py-6 md:px-8", className)}>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-7 w-1/2" />
        <Skeleton className="h-3.5 w-1/3" />
      </div>
      <Skeleton className="h-10 w-full" />
      <SkeletonRows count={4} />
    </div>
  );
}

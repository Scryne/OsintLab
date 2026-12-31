"use client";

import { usePathname } from "next/navigation";
import { HelpCircle } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { helpFor } from "@/lib/page-help";

/** Sayfa rehberi: içerik yoldan seçilir (`lib/page-help.ts`). Rehberi olmayan yolda düğme çıkmaz. */
export function PageHelpButton({ className }: { className?: string }) {
  const pathname = usePathname();
  const help = helpFor(pathname);
  if (!help) return null;

  return (
    <Dialog>
      <DialogTrigger
        aria-label={`${help.title} nasıl kullanılır`}
        title="Bu sayfa nasıl kullanılır"
        className={cn("flex shrink-0 items-center justify-center rounded-md text-text-secondary transition-colors hover:text-foreground", className)}
      >
        <HelpCircle aria-hidden className="size-4.5" />
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{help.title} nasıl kullanılır</DialogTitle>
          <DialogDescription>Hangi iş hangi sırayla yapılır, neye dikkat edilir.</DialogDescription>
        </DialogHeader>

        <ol className="flex flex-col divide-y divide-line">
          {help.steps.map((step, i) => (
            <li key={step} className="grid grid-cols-[1.5rem_minmax(0,1fr)] py-2.5 leading-relaxed text-text-secondary first:pt-0">
              <span className="font-display text-text-tertiary tabular-nums">{i + 1}</span>
              <span className="text-pretty">{step}</span>
            </li>
          ))}
        </ol>
        {help.warnings && help.warnings.length > 0 && (
          <div className="rounded-lg bg-priority-high/15 px-4 py-3">
            <p className="font-display font-semibold text-priority-high-text">Dikkat</p>
            <ul className="mt-1.5 flex flex-col gap-2">
              {help.warnings.map((w) => (
                <li key={w} className="leading-relaxed text-pretty text-text-secondary">
                  {w}
                </li>
              ))}
            </ul>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

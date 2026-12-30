import type { WorkflowStep } from "@/lib/types";
import { cn } from "@/lib/utils";

const STEPS: { key: WorkflowStep; label: string; href: string }[] = [
  { key: "research_question", label: "Soru", href: "#icerik" },
  { key: "scope", label: "Kapsam", href: "#kapsam" },
  { key: "sources", label: "Kaynaklar", href: "#kaynaklar" },
  { key: "observations", label: "Gözlemler", href: "#gozlemler" },
  { key: "claims", label: "İddialar", href: "#iddialar" },
  { key: "evidence", label: "Kanıtlar", href: "#kanitlar" },
  { key: "hypotheses", label: "Hipotezler", href: "#hipotezler" },
  { key: "analysis", label: "Analiz", href: "#analiz" },
  { key: "findings", label: "Bulgular", href: "#bulgular" },
  { key: "conclusion", label: "Sonuç", href: "#sonuc" },
];

/** Soruşturmanın adımları. İlerleme çubuğu değil kontrol listesi: adımlar sırayla dolmak zorunda
 * değildir, şerit "neresi boş" sorusunu cevaplar ve o bölüme götürür. */
export function WorkflowRail({ steps }: { steps: Record<WorkflowStep, boolean> }) {
  return (
    <nav aria-label="Soruşturma adımları" className="overflow-x-auto">
      <ol className="flex min-w-max">
        {STEPS.map((s, i) => {
          const done = steps[s.key];
          return (
            <li key={s.key} className="relative flex-1">
              {i > 0 && <span aria-hidden className="absolute top-[0.8125rem] right-1/2 left-[-50%] h-px bg-line" />}
              <a href={s.href} className="group flex min-w-22 flex-col items-center gap-1.5 px-2 pt-2 pb-1 text-[0.8125rem]">
                <span aria-hidden className={cn("relative size-2.5 border", done ? "border-foreground bg-foreground" : "border-line-strong bg-background")} />
                <span className={cn("font-display group-hover:underline group-hover:underline-offset-3", done ? "text-foreground" : "text-text-tertiary")}>
                  {s.label}
                  <span className="sr-only">{done ? ", dolu" : ", boş"}</span>
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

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
 * değildir. Dolan adımın yatağı açık, boş kalanı taralıdır; şerit "neresi boş" sorusunu cevaplar ve o
 * bölüme götürür. */
export function WorkflowRail({ steps }: { steps: Record<WorkflowStep, boolean> }) {
  return (
    <nav aria-label="Soruşturma adımları">
      <ol className="grid grid-cols-5 gap-x-0.5 gap-y-2 lg:grid-cols-10">
        {STEPS.map((s) => {
          const done = steps[s.key];
          return (
            <li key={s.key}>
              <a href={s.href} className="group block py-1 text-sm">
                <span aria-hidden className={cn("block h-2.5", done ? "bg-karar" : "dolgu-eksik")} />
                <span className={cn("mt-1.5 block group-hover:underline group-hover:underline-offset-3", done ? "text-text-secondary" : "font-medium text-foreground")}>
                  {s.label}
                  <span className={done ? "sr-only" : "font-normal text-text-tertiary"}>{done ? ", dolu" : " boş"}</span>
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

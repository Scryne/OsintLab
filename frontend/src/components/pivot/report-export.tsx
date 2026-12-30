"use client";

import { useState } from "react";
import { API_BASE } from "@/lib/api";
import { Field } from "@/components/forms/form-dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const TLP = {
  CLEAR: "TLP:CLEAR, sınırsız",
  GREEN: "TLP:GREEN, topluluk içi",
  AMBER: "TLP:AMBER, kurum içi",
  "AMBER+STRICT": "TLP:AMBER+STRICT, yalnız kendi kurumu",
  RED: "TLP:RED, yalnız adı geçenler",
} as const;

/** Soruşturma raporu: kayıtlardan derlenir, yorum yalnız analistin kendi Analiz ve Sonuç metnidir. */
export function ReportExport({ investigationId }: { investigationId: string }) {
  const [tlp, setTlp] = useState<keyof typeof TLP>("CLEAR");
  const base = `${API_BASE}/investigations/${investigationId}/report?tlp=${encodeURIComponent(tlp)}`;
  return (
    <div className="flex flex-col gap-3">
      <Field id="rapor-tlp" label="Kiminle paylaşılabilir?" hint="Etiket raporun başına yazılır.">
        <Select value={tlp} items={TLP} onValueChange={(v) => v && setTlp(v as keyof typeof TLP)}>
          <SelectTrigger id="rapor-tlp" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(TLP).map(([k, label]) => (
              <SelectItem key={k} value={k}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" nativeButton={false} render={<a href={`${base}&format=html`} target="_blank" rel="noopener noreferrer" />}>
          Raporu aç
        </Button>
        <Button size="sm" variant="outline" nativeButton={false} render={<a href={`${base}&format=md&download=true`} />}>
          Markdown indir
        </Button>
      </div>
    </div>
  );
}

"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { errText } from "@/lib/format";
import { Section } from "@/components/desk/page";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";

/** Analiz ve Sonuç: analistin kendi metni, yerinde yazılır. */
export function InvestigationNarrative({
  id,
  investigationId,
  field,
  value,
  label,
  placeholder,
  empty,
  readOnly = false,
  onSaved,
}: {
  id: string;
  investigationId: string;
  field: "analysis" | "conclusion";
  value: string | null;
  label: string;
  placeholder: string;
  empty: string;
  /** Kapanmış soruşturmada metin değişmez; backend de 409 döner. */
  readOnly?: boolean;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    if (draft === null || saving) return;
    setSaving(true);
    try {
      await api.investigations.updateNarrative(investigationId, { [field]: draft.trim() });
      toast(`${label} kaydedildi.`, "success");
      setDraft(null);
      onSaved();
    } catch (err) {
      toast(errText(err, "Metin kaydedilemedi."), "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section
      id={id}
      title={label}
      aside={
        draft === null && !readOnly ? (
          <Button size="xs" variant="outline" aria-label={value ? `${label} metnini düzenle` : `${label} yaz`} onClick={() => setDraft(value ?? "")}>
            {value ? "Düzenle" : "Yaz"}
          </Button>
        ) : undefined
      }
    >
      {draft !== null ? (
        <div className="flex max-w-3xl flex-col gap-3">
          <Textarea
            aria-label={label}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) save();
            }}
            placeholder={placeholder}
            rows={field === "analysis" ? 10 : 5}
            autoFocus
          />
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={save} disabled={saving || draft === (value ?? "")}>
              {saving ? "Kaydediliyor…" : "Kaydet"}
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setDraft(null)}>
              Vazgeç
            </Button>
          </div>
        </div>
      ) : value ? (
        <p className="max-w-3xl leading-relaxed wrap-anywhere whitespace-pre-wrap">{value}</p>
      ) : (
        <p className="max-w-2xl leading-relaxed text-pretty text-text-tertiary">{readOnly ? "Yazılmadan kapatıldı." : empty}</p>
      )}
    </Section>
  );
}

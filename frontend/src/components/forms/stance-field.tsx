"use client";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Field } from "@/components/forms/form-dialog";

/** Kanıtın iddiaya ya da hipoteze göre yönü. */
export function StanceField<T extends string>({ id, value, onChange, options, hint }: { id: string; value: T; onChange: (v: T) => void; options: Record<T, string>; hint?: string }) {
  return (
    <Field id={id} label="Bu kanıt ne yapıyor?" hint={hint}>
      <Select value={value} items={options} onValueChange={(v) => v && onChange(v as T)}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {(Object.entries(options) as [T, string][]).map(([v, label]) => (
            <SelectItem key={v} value={v}>
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

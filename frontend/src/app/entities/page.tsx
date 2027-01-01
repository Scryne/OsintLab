"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { fmtDate, fmtInt, fmtScore, matches } from "@/lib/format";
import { entityTypeLabel, entityTypeSuggestions, entityTypeValue } from "@/lib/labels";
import { useApi } from "@/lib/use-api";
import { Page, PageHeader } from "@/components/desk/page";
import { Profil } from "@/components/provenance/profil";
import { Table, Td, Th } from "@/components/desk/table";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { TypeCombo } from "@/components/forms/type-combo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Claim } from "@/lib/types";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";

const TYPES = entityTypeSuggestions(["Person", "Organization", "Company", "Location", "AI Model", "Product", "Domain", "Vessel", "Aircraft", "Malware"]);
const ALL = "*";

export default function EntitiesPage() {
  const { data: entities, error, loading, reload } = useApi(() => api.entities.list(), []);
  const { data: claims } = useApi(() => api.claims.list(), []);
  const [query, setQuery] = useState("");
  const [type, setType] = useState(ALL);

  const stats = useMemo(() => {
    const m = new Map<string, { n: number; best: number; list: Claim[] }>();
    for (const c of claims ?? []) {
      if (!c.about_entity_id || c.valid_to) continue;
      const s = m.get(c.about_entity_id) ?? { n: 0, best: 0, list: [] };
      m.set(c.about_entity_id, { n: s.n + 1, best: Math.max(s.best, c.confidence), list: [...s.list, c] });
    }
    return m;
  }, [claims]);
  const types = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of entities ?? []) m.set(entityTypeLabel(e.entity_type), (m.get(entityTypeLabel(e.entity_type)) ?? 0) + 1);
    return [...m].sort((a, b) => b[1] - a[1]);
  }, [entities]);
  const rows = useMemo(
    () =>
      (entities ?? [])
        .filter((e) => (type === ALL || entityTypeLabel(e.entity_type) === type) && matches(query, e.name, ...e.aliases))
        .sort((a, b) => (stats.get(b.id)?.n ?? 0) - (stats.get(a.id)?.n ?? 0) || a.name.localeCompare(b.name, "tr")),
    [entities, type, query, stats]
  );
  const typeItems = { [ALL]: "Bütün türler", ...Object.fromEntries(types.map(([t, n]) => [t, `${t} (${n})`])) };

  return (
    <Page>
      <PageHeader
        title={!entities ? "Varlıklar" : entities.length ? `${fmtInt(entities.length)} varlık` : "Henüz varlık yok"}
        lead={claims && entities?.length ? `${fmtInt(entities.length - stats.size)} tanesi hakkında henüz bir iddia yok; adı yalnızca başka iddialarda geçiyor.` : undefined}
        actions={
          <FormDialog trigger={<Button>Yeni varlık</Button>} title="Yeni varlık" description="Kişi, kurum, ürün ya da konum. Eklediğin andan sonra metinlerde adı aranır.">
            <NewEntity types={entities?.map((e) => e.entity_type) ?? []} />
          </FormDialog>
        }
      />
      <div className="flex flex-wrap gap-2">
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Ad ya da diğer ad ara" aria-label="Varlık ara" className="w-full sm:w-80" />
        <Select value={type} items={typeItems} onValueChange={(v) => v && setType(v)}>
          <SelectTrigger aria-label="Tür süzgeci" className="w-full sm:w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(typeItems).map(([v, label]) => (
              <SelectItem key={v} value={v}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      {loading && !entities && <SkeletonRows count={8} />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {entities && rows.length === 0 && (
        <EmptyState
          title={entities.length ? "Eşleşen varlık yok" : "Henüz varlık yok"}
          description={entities.length ? "Aramayı ya da tür süzgecini gevşet." : "Elle ekleyebilir ya da iddia metinlerinden çıkarılan adayları gözden geçirebilirsin."}
          action={
            entities.length ? undefined : (
              <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/entities/candidates" />}>
                Varlık adayları
              </Button>
            )
          }
        />
      )}
      {rows.length > 0 && (
        <Table className="sm:panel sm:px-5 sm:pt-4 sm:pb-2" caption="Varlıklar">
          <thead>
            <tr>
              <Th>Varlık</Th>
              <Th>Tür</Th>
              <Th num>İddia</Th>
              <Th>İddiaların puanı</Th>
              <Th num>En yüksek güven</Th>
              <Th num>Eklenme</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => {
              const s = stats.get(e.id);
              return (
                <tr key={e.id}>
                  <Td className="min-w-52">
                    <Link href={`/entities/${e.id}`} className="font-medium hover:underline hover:decoration-line-strong hover:underline-offset-3">
                      {e.name}
                    </Link>
                    {e.aliases.length > 0 && <span className="block text-sm text-text-tertiary">{e.aliases.join(", ")}</span>}
                  </Td>
                  <Td ad="Tür" className="whitespace-nowrap text-text-secondary">{entityTypeLabel(e.entity_type)}</Td>
                  <Td ad="İddia" num>
                    {claims ? fmtInt(s?.n ?? 0) : "–"}
                  </Td>
                  <Td ad="İddiaların puanı" className="w-64">{s && <Profil claims={s.list} />}</Td>
                  <Td ad="En yüksek güven" num>{s ? fmtScore(s.best) : <span className="text-text-tertiary">–</span>}</Td>
                  <Td ad="Eklenme" num className="text-text-tertiary">
                    {fmtDate(e.created_at)}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
    </Page>
  );
}

function NewEntity({ types }: { types: string[] }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [type, setType] = useState("");
  const [aliases, setAliases] = useState("");
  return (
    <DialogForm
      submitLabel="Varlığı ekle"
      busyLabel="Ekleniyor…"
      ready={!!name.trim() && !!type.trim()}
      onSubmit={async () => {
        const created = await api.entities.create({ entity_type: entityTypeValue(type), name: name.trim(), aliases: aliases.split(",").map((a) => a.trim()).filter(Boolean) });
        router.push(`/entities/${created.id}`);
      }}
    >
      <Field id="varlik-ad" label="Ad">
        <Input id="varlik-ad" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field id="varlik-tur" label="Tür" hint="Listede yoksa kendin yazabilirsin.">
        <TypeCombo id="varlik-tur" value={type} onChange={setType} suggestions={[...TYPES, ...entityTypeSuggestions(types)]} placeholder="Örnek: Kurum" />
      </Field>
      <Field id="varlik-diger" label="Diğer adlar" optional hint="Virgülle ayır. Metinlerde bunlar da aranır.">
        <Input id="varlik-diger" value={aliases} onChange={(e) => setAliases(e.target.value)} placeholder="Örnek: Fancy Bear, Sofacy" />
      </Field>
    </DialogForm>
  );
}

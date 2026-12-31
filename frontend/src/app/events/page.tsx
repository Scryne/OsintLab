"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { errText, firstLine, fmtDate, fmtInt, matches } from "@/lib/format";
import type { EventCandidate } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { Page, PageHeader } from "@/components/desk/page";
import { Table, Td, Th } from "@/components/desk/table";
import { dayToIso, EVENT_TYPES, NewEventDialog } from "@/components/forms/event-form";
import { Field } from "@/components/forms/form-dialog";
import { TypeCombo } from "@/components/forms/type-combo";
import { Akis } from "@/components/havza/akis";
import { Savak } from "@/components/havza/savak";
import { ConfidenceBadge, Puan } from "@/components/provenance/confidence";
import { useBasis } from "@/lib/basis";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { TabCount, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";

export default function EventsPage() {
  const [tab, setTab] = useState<"events" | "candidates">("events");
  const [query, setQuery] = useState("");
  const events = useApi(() => api.events.list(), []);
  const candidates = useApi(() => api.events.candidates(2), []);
  const types = events.data?.map((e) => e.event_type) ?? [];

  const rows = useMemo(
    () => (events.data ?? []).filter((e) => matches(query, e.title, e.event_type, e.location)).sort((a, b) => (b.occurred_at ?? b.created_at).localeCompare(a.occurred_at ?? a.created_at)),
    [events.data, query]
  );

  return (
    <Page>
      <PageHeader
        title={!events.data ? "Olaylar" : candidates.data?.length ? `${fmtInt(events.data.length)} olay, ${fmtInt(candidates.data.length)} aday` : `${fmtInt(events.data.length)} olay`}
        lead="Aynı olayı anlatan iddialar burada toplanır; böylece tek bir varlığın altında yığılmazlar."
        actions={<NewEventDialog existingTypes={types} />}
      />
      <Tabs value={tab} onValueChange={(v) => v && setTab(v as typeof tab)}>
        <TabsList aria-label="Olay görünümü">
          <TabsTrigger value="events">
            Olaylar <TabCount value={events.data?.length} />
          </TabsTrigger>
          <TabsTrigger value="candidates">
            Olay adayları <TabCount value={candidates.data?.length} />
          </TabsTrigger>
        </TabsList>

        <TabsContent value="events" className="mt-6">
          {(events.data?.length ?? 0) > 8 && <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Olay, tür ya da yer ara" aria-label="Olay ara" className="mb-6 max-w-sm" />}
          {events.loading && !events.data && <SkeletonRows count={6} />}
          {events.error && <ErrorState error={events.error} onRetry={events.reload} />}
          {events.data && rows.length === 0 && (
            <EmptyState
              title={query ? "Eşleşen olay yok" : "Henüz olay yok"}
              description={query ? "Aramayı gevşet." : "Doğrulama kümelerinden çıkan adayları gözden geçirebilir ya da elle bir olay ekleyebilirsin."}
              action={
                !query && candidates.data?.length ? (
                  <Button size="sm" variant="outline" onClick={() => setTab("candidates")}>
                    {candidates.data.length} adayı gör
                  </Button>
                ) : undefined
              }
            />
          )}
          {rows.length > 0 && (
            <Table caption="Olaylar, en yeniden eskiye">
              <thead>
                <tr>
                  <Th>Tarih</Th>
                  <Th>Olay</Th>
                  <Th>Tür</Th>
                  <Th>Yer</Th>
                  <Th>Güven</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id}>
                    <Td className="whitespace-nowrap text-text-secondary tabular-nums">
                      {fmtDate(e.occurred_at ?? e.created_at)}
                      {/* Olduğu gün ile kaydedildiği gün ayrı bilgilerdir. */}
                      {!e.occurred_at && <span className="block text-sm text-text-tertiary">kayıt tarihi</span>}
                    </Td>
                    <Td className="min-w-64">
                      <Link href={`/events/${e.id}`} className="font-medium text-pretty hover:underline hover:decoration-line-strong hover:underline-offset-3">
                        {e.title}
                      </Link>
                    </Td>
                    <Td ad="Tür" className="text-text-secondary">{e.event_type}</Td>
                    <Td ad="Yer" className="text-text-secondary">{e.location ?? "–"}</Td>
                    <Td ad="Güven" className="whitespace-nowrap">
                      <ConfidenceBadge state={e.knowledge_state} confidence={e.confidence} />
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </TabsContent>

        <TabsContent value="candidates" className="mt-6">
          {candidates.loading && !candidates.data && <SkeletonRows count={5} />}
          {candidates.error && <ErrorState error={candidates.error} onRetry={candidates.reload} />}
          {candidates.data?.length === 0 && (
            <EmptyState
              title="Olay adayı yok"
              description="Birbirini doğrulayan iddiaları bağladığında, bağlı her küme burada bir olay adayı olur."
              action={
                <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/corroboration" />}>
                  Doğrulama adayları
                </Button>
              }
            />
          )}
          {!!candidates.data?.length && (
            <p className="mb-6 max-w-2xl leading-relaxed text-text-secondary">
              Birbirini doğrulayan iddialar aynı olayı anlatıyor olabilir. Kümeye ait olmayanı çıkar, olaya adını sen ver.
            </p>
          )}
          <div className="flex flex-col gap-5">
            {candidates.data?.map((c) => (
              <Candidate key={c.claims.map((x) => x.id).join()} candidate={c} types={types} />
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </Page>
  );
}

function Candidate({ candidate, types }: { candidate: EventCandidate; types: string[] }) {
  const toast = useToast();
  const router = useRouter();
  const [selected, setSelected] = useState(() => candidate.claims.map((c) => c.id));
  const [title, setTitle] = useState("");
  const [type, setType] = useState("");
  const [day, setDay] = useState("");
  const [busy, setBusy] = useState(false);
  const root = useRef<HTMLFormElement>(null);
  const basis = useBasis(candidate.claims);
  const base = `aday-${candidate.claims[0]?.id}`;
  // Kollar olayın kenarında üst üste binmez: her biri bir öncekinin bittiği yerden girer.
  const chosen = candidate.claims.filter((c) => selected.includes(c.id));
  const width = (c: { confidence: number }) => 4 + c.confidence * 18;
  const total = chosen.reduce((n, c) => n + width(c), 0);
  const kollar = chosen.map((c, i) => ({
    from: `aday/${c.id}`,
    to: `olay/${base}`,
    color: "var(--yatak)",
    w: width(c),
    wTo: width(c),
    dyTo: chosen.slice(0, i).reduce((n, x) => n + width(x), 0) + width(c) / 2 - total / 2,
  }));
  const ready = !!title.trim() && !!type.trim() && selected.length > 0;

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    try {
      const res = await api.events.fromCluster({ title: title.trim(), event_type: type.trim(), occurred_at: dayToIso(day), claim_ids: selected });
      toast(`Olay kuruldu: ${fmtInt(res.linked_claims)} iddia, ${fmtInt(res.linked_entities.length)} varlık bağlandı.`, "success");
      router.push(`/events/${res.event.id}`);
    } catch (err) {
      toast(errText(err, "Olay kurulamadı."), "error");
      setBusy(false);
    }
  }

  return (
    <form ref={root} onSubmit={create} className="satir-sanal panel relative grid gap-x-28 gap-y-5 p-4 sm:p-6 xl:grid-cols-[minmax(0,1fr)_23rem]">
      <div className="min-w-0">
        <p className="text-sm text-text-secondary">
          {fmtInt(candidate.claim_count)} iddia, {fmtInt(candidate.independent_source_count)} bağımsız kaynak
          {candidate.source_count !== candidate.independent_source_count && ` (${fmtInt(candidate.source_count)} kaynağın bir kısmı aynı kökten)`}
        </p>
        <ul className="mt-2">
          {candidate.claims.map((c) => (
            <li key={c.id} data-kol={`aday/${c.id}`} className={cn("flex items-start gap-3 py-3", !selected.includes(c.id) && "opacity-55")}>
              <Checkbox
                checked={selected.includes(c.id)}
                onCheckedChange={(on) => setSelected((s) => (on ? [...s, c.id] : s.filter((x) => x !== c.id)))}
                aria-label={`Olaya kat: ${firstLine(c.text, 80)}`}
                className="mt-0.5"
              />
              <Savak confidence={c.confidence} basis={basis.get(c.id)} contradicted={c.knowledge_state === "CONTRADICTED"} className="h-14 w-6" />
              <div className="min-w-0 flex-1">
                <p className="leading-snug text-pretty wrap-anywhere">{firstLine(c.text)}</p>
                <p className="mt-1 flex flex-wrap gap-x-4 text-sm text-text-tertiary">
                  {c.source_name}
                  {c.about_entity_name && <span>şu an {c.about_entity_name} hakkında</span>}
                </p>
              </div>
              <Puan state={c.knowledge_state} confidence={c.confidence} />
            </li>
          ))}
        </ul>
      </div>
      <div data-kol={`olay/${base}`} className="tas flex flex-col gap-4 self-center rounded-xl p-5">
        <Field id={`${base}-baslik`} label="Ne oldu?">
          <Input id={`${base}-baslik`} value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field id={`${base}-tur`} label="Tür">
            <TypeCombo id={`${base}-tur`} value={type} onChange={setType} suggestions={[...EVENT_TYPES, ...types]} placeholder="lansman" />
          </Field>
          <Field id={`${base}-gun`} label="Ne zaman?">
            <Input id={`${base}-gun`} type="date" value={day} onChange={(e) => setDay(e.target.value)} />
          </Field>
        </div>
        <p className="text-sm leading-relaxed text-pretty text-text-tertiary">
          {fmtInt(selected.length)} iddia bu olaya bağlanır.
          {candidate.entities.length > 0 && ` ${candidate.entities.map((e) => e.name).join(", ")} olaya karışan taraf olarak bağlı kalır.`}
        </p>
        <Button type="submit" disabled={busy || !ready} className="self-start">
          {busy ? "Kuruluyor…" : "Olayı kur"}
        </Button>
      </div>
      <Akis kap={root} kollar={kollar} className="max-xl:hidden" />
    </form>
  );
}

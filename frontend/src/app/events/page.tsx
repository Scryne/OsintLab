"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { errText, firstLine, fmtInt, matches } from "@/lib/format";
import type { Claim, EventCandidate, EventItem } from "@/lib/types";
import { useApi } from "@/lib/use-api";
import { Page, PageHeader } from "@/components/desk/page";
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
  const claims = useApi(() => api.claims.list(), []);
  const sources = useApi(() => api.sources.list(), []);
  const names = useMemo(() => new Map(sources.data?.map((s) => [s.id, s.name])), [sources.data]);
  const byEvent = useMemo(() => {
    const m = new Map<string, Claim[]>();
    for (const c of claims.data ?? []) if (c.about_event_id) m.set(c.about_event_id, [...(m.get(c.about_event_id) ?? []), c]);
    for (const list of m.values()) list.sort((a, b) => b.confidence - a.confidence);
    return m;
  }, [claims.data]);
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
            <ol className="flex flex-col gap-5">
              {rows.map((e) => (
                <OlayKarti key={e.id} event={e} claims={byEvent.get(e.id) ?? []} sources={names} />
              ))}
            </ol>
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

/** Olay, iddialarının aktığı yerdir: solda olayı anlatan iddialar, sağda günü, yeri ve güveniyle olay.
 * Kolların kalınlığı iddianın puanı. */
function OlayKarti({ event: e, claims, sources }: { event: EventItem; claims: Claim[]; sources: Map<string, string> }) {
  const root = useRef<HTMLLIElement>(null);
  const basis = useBasis(claims);
  const shown = claims.slice(0, 3);
  const width = (c: Claim) => 4 + c.confidence * 24;
  const total = shown.reduce((n, c) => n + width(c), 0);
  const kollar = shown.map((c, i) => ({
    from: `iddia/${c.id}`,
    to: "olay",
    color: "var(--yatak)",
    w: width(c),
    wTo: width(c),
    dyTo: shown.slice(0, i).reduce((n, x) => n + width(x), 0) + width(c) / 2 - total / 2,
  }));
  const day = new Date(e.occurred_at ?? e.created_at);
  return (
    <li ref={root} className="satir-sanal panel relative grid gap-x-28 gap-y-4 p-4 sm:p-6 lg:grid-cols-[minmax(0,36rem)_minmax(0,1fr)]">
      <div data-kol="olay" className="tas flex items-center gap-5 self-center rounded-xl p-5 lg:order-last">
        <p className="w-16 shrink-0 text-center leading-none">
          <span className="block text-4xl font-medium tabular-nums">{day.getDate()}</span>
          <span className="mt-1.5 block text-sm text-text-secondary">{day.toLocaleDateString("tr-TR", { month: "short", year: "numeric" })}</span>
          {/* Olduğu gün ile kaydedildiği gün ayrı bilgilerdir. */}
          {!e.occurred_at && <span className="mt-1 block text-sm text-text-tertiary">kayıt günü</span>}
        </p>
        <div className="min-w-0">
          <h2 className="text-lg leading-snug font-medium text-pretty">
            <Link href={`/events/${e.id}`} className="wrap-anywhere hover:underline hover:underline-offset-3">
              {e.title}
            </Link>
          </h2>
          <p className="mt-0.5 text-sm wrap-anywhere text-text-secondary">
            {e.event_type}
            {e.location && `, ${e.location}`}
          </p>
          <ConfidenceBadge state={e.knowledge_state} confidence={e.confidence} className="mt-2.5" />
        </div>
      </div>
      <div className="min-w-0 self-center">
        {claims.length === 0 && <p className="max-w-md text-pretty text-text-tertiary">Bu olaya henüz iddia bağlı değil. Kuyrukta terfi ettirirken ya da olayın sayfasından bağlanır.</p>}
        <ul>
          {shown.map((c) => (
            <li key={c.id} data-kol={`iddia/${c.id}`} className="flex items-start gap-3.5 py-2 lg:pr-4">
              <Savak confidence={c.confidence} basis={basis.get(c.id)} contradicted={c.knowledge_state === "CONTRADICTED"} className="h-14 w-6" />
              <div className="min-w-0 flex-1">
                <Link href={`/claims/view?id=${encodeURIComponent(c.id)}`} className="leading-snug text-pretty wrap-anywhere hover:underline hover:underline-offset-3">
                  {firstLine(c.text)}
                </Link>
                <p className="mt-0.5 text-sm text-text-tertiary">{sources.get(c.source_id)}</p>
              </div>
              <Puan state={c.knowledge_state} confidence={c.confidence} />
            </li>
          ))}
        </ul>
        {claims.length > shown.length && (
          <Link href={`/events/${e.id}`} className="link mt-1 inline-block text-sm text-text-secondary">
            {fmtInt(claims.length - shown.length)} iddia daha
          </Link>
        )}
      </div>
      <Akis kap={root} kollar={kollar} className="max-lg:hidden" />
    </li>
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

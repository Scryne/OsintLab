"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { ExternalLink } from "lucide-react";
import { useBasis } from "@/lib/basis";
import { cn } from "@/lib/utils";
import { Akis } from "@/components/havza/akis";
import { Savak, sonrasi } from "@/components/havza/savak";
import { api } from "@/lib/api";
import { errText, firstLine, fmtDate, fmtInt, fmtScore, restLines } from "@/lib/format";
import { statusLabel } from "@/lib/labels";
import { useApi } from "@/lib/use-api";
import type { CandidateKind, Claim, ClaimLinkBatchResult, CorroborationCandidate, ObservationCorroborationCandidate } from "@/lib/types";
import { PageHeader, RawText } from "@/components/desk/page";
import { DetailPane, ListRow, SelectionBar, Workbench, useListKeys, useSelection } from "@/components/desk/workbench";
import { CONFIDENCE_LABEL_TR, SUPPORTED_THRESHOLD } from "@/components/provenance/confidence";
import { ProvenanceBlock } from "@/components/provenance/provenance-label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Kbd } from "@/components/ui/kbd";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { TabCount, Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";

type Tab = "pairs" | "observations" | "warnings";

type Row =
  | { type: "pair"; key: string; data: CorroborationCandidate }
  | { type: "observation"; key: string; data: ObservationCorroborationCandidate };

const KIND_LABEL: Record<CandidateKind, string> = {
  CORROBORATION: "Bağımsız doğrulama",
  DERIVED_SUSPECT: "Türetme şüphesi",
  SHARED_ROOT: "Ortak kök",
  SAME_SOURCE_DUPLICATE: "Aynı kaynaktan yineleme",
};

/** Uçlar en güçlü adayları önce verir; sınıra gelindiyse başlık bunu söyler. */
const LIMIT = 300;

const pairKey = (c: CorroborationCandidate) => [c.claim_a.id, c.claim_b.id].sort().join("|");

const EMPTY: Record<Tab, { title: string; description: string }> = {
  pairs: { title: "Doğrulama adayı yok", description: "Aynı olayı anlatan ve bağımsız kaynaktan gelen iki iddia bulunamadı. Yeni içerik terfi ettikçe burası dolar." },
  observations: { title: "Gözlemlerden aday çıkmadı", description: "Doğrulayanı olmayan iddialar, bekleyen ham gözlemler arasında aranır. Şu an aynı olayı bağımsız olarak veren bir gözlem yok." },
  warnings: { title: "Uyarı yok", description: "Türetilmiş kaynak ya da yinelenen kayıt bulunmadı." },
};

/** Doğrulama: tek kaynaklı iddia 0,45 eşiğini kendi başına geçemez (kaynak en çok 0,40 verir).
 * Bu ekran ikinci, bağımsız kaynağı bulur ve bağı kurmanın puanı nereye taşıyacağını gösterir. */
export default function CorroborationPage() {
  const toast = useToast();
  const [tab, setTab] = useState<Tab>("pairs");
  const [currentKey, setCurrentKey] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<ClaimLinkBatchResult | null>(null);

  const pairs = useApi(() => api.claims.corroborationCandidates({ limit: LIMIT }), []);
  // İddia ↔ gözlem araması ayrı bir uç: doğrulayan çoğu zaman hâlâ ham gözlem olarak durur.
  const observations = useApi(() => api.claims.observationCandidates({ limit: LIMIT }), []);
  const claims = useApi(() => api.claims.list(), []);

  const linkable = useMemo(() => (pairs.data ?? []).filter((c) => c.kind === "CORROBORATION"), [pairs.data]);
  const warnings = useMemo(() => (pairs.data ?? []).filter((c) => c.kind !== "CORROBORATION"), [pairs.data]);
  const fromObservations = useMemo(() => (observations.data ?? []).filter((c) => c.kind === "CORROBORATION"), [observations.data]);

  const rows: Row[] = useMemo(
    () =>
      tab === "observations"
        ? fromObservations.map((data) => ({ type: "observation", key: `${data.claim_id}|${data.observation_id}`, data }))
        : (tab === "pairs" ? linkable : warnings).map((data) => ({ type: "pair", key: pairKey(data), data })),
    [tab, linkable, warnings, fromObservations]
  );
  const source = tab === "observations" ? observations : pairs;
  const selection = useSelection(tab === "pairs" ? rows.map((r) => r.key) : []);
  const found = rows.findIndex((r) => r.key === currentKey);
  const index = found >= 0 ? found : 0;
  const current = rows[index] ?? null;

  function reloadAll() {
    pairs.reload();
    observations.reload();
    claims.reload();
  }
  async function run(work: () => Promise<void>, fallback: string) {
    if (busy) return;
    setBusy(true);
    try {
      await work();
      reloadAll();
    } catch (err) {
      toast(errText(err, fallback), "error");
    } finally {
      setBusy(false);
    }
  }

  const link = (list: CorroborationCandidate[], kind: "CORROBORATES" | "CONTRADICTS") =>
    run(async () => {
      const res = await api.claims.linkBatch(list.map((p) => ({ claim_a_id: p.claim_a.id, claim_b_id: p.claim_b.id, link: kind })));
      setResult(res);
      selection.clear();
      toast(`${fmtInt(res.linked)} bağ kuruldu.${res.skipped ? ` ${res.skipped} çift reddedildi.` : ""}`, res.linked ? "success" : "default");
    }, "Bağ kurulamadı.");

  /** Yineleme silinmez: eskisinin geçerliliği yenisinin başladığı anda sonlanır, kayıt durur. */
  const closeDuplicate = (c: CorroborationCandidate) =>
    run(async () => {
      const [older, newer] = [c.claim_a, c.claim_b].sort((x, y) => new Date(x.valid_from).getTime() - new Date(y.valid_from).getTime());
      await api.claims.addSupersede(newer.id, older.id);
      toast("Yineleme kapatıldı. Eski iddia silinmedi, geçerliliği sonlandı.", "success");
    }, "Yineleme kapatılamadı.");

  const promote = (c: ObservationCorroborationCandidate) =>
    run(async () => {
      if (!c.suggested_source_id) return;
      await api.observations.promote(c.observation_id, {
        source_id: c.suggested_source_id,
        about_entity_id: c.claim_about_entity_id,
        about_event_id: c.claim_about_event_id,
        corroborates: [c.claim_id],
      });
      toast("Gözlem terfi etti ve iddiayı doğrulayan olarak bağlandı.", "success");
    }, "Terfi tamamlanamadı.");

  useListKeys({
    count: rows.length,
    index,
    setIndex: (i) => setCurrentKey(rows[i].key),
    keys: {
      x: () => tab === "pairs" && current && selection.toggle(current.key),
      d: () => {
        if (tab !== "pairs") return;
        const chosen = selection.some ? linkable.filter((c) => selection.has(pairKey(c))) : current?.type === "pair" ? [current.data] : [];
        if (chosen.length) link(chosen, "CORROBORATES");
      },
    },
  });

  const live = (claims.data ?? []).filter((c) => !c.valid_to);
  const contradicted = live.filter((c) => c.knowledge_state === "CONTRADICTED").length;
  const supported = live.filter((c) => c.confidence >= SUPPORTED_THRESHOLD && c.knowledge_state !== "CONTRADICTED").length;
  // Bir iddia birden çok çiftte geçebilir; başlık çifti değil iddiayı sayar.
  const total = new Set([...linkable.flatMap((c) => [c.claim_a.id, c.claim_b.id]), ...fromObservations.map((c) => c.claim_id)]).size;
  const capped = pairs.data?.length === LIMIT || observations.data?.length === LIMIT;

  return (
    <Workbench
      listLabel="Doğrulama adayları"
      detailTitle={current ? "Aday ayrıntısı" : "Aday"}
      open={opened && !!current}
      onClose={() => setOpened(false)}
      header={
        <PageHeader
          title={!pairs.data || !observations.data ? "Doğrulama" : total ? `${capped ? "En az " : ""}${fmtInt(total)} iddia ikinci bir kaynakla güçlenebilir` : "Doğrulanabilecek yeni bir çift yok"}
          lead={
            claims.data && (
              <>
                Geçerli {fmtInt(live.length)} iddianın {fmtInt(supported)} tanesi 0,45 eşiğini geçti, {fmtInt(contradicted)} tanesi çelişkili, kalanı eşiğin altında. Kaynak tek
                başına en çok 0,40 verir; gerisi bağımsız doğrulama ve kanıtla açılır.
              </>
            )
          }
        />
      }
      toolbar={
        <>
          <Tabs value={tab} onValueChange={(v) => v && setTab(v as Tab)}>
            <TabsList className="px-4 md:pl-8" aria-label="Aday türü">
              <TabsTrigger value="pairs">
                İddia çiftleri <TabCount value={linkable.length} />
              </TabsTrigger>
              <TabsTrigger value="observations">
                Bekleyen gözlemler <TabCount value={fromObservations.length} />
              </TabsTrigger>
              <TabsTrigger value="warnings">
                Bağımsız olmayanlar <TabCount value={warnings.length} />
              </TabsTrigger>
            </TabsList>
          </Tabs>
          {tab === "pairs" && linkable.length > 0 && (
            <SelectionBar className="border-b-0">
              <Checkbox checked={selection.all} indeterminate={selection.some && !selection.all} onCheckedChange={selection.setAll} aria-label="Bütün çiftleri seç" />
              <span className="text-sm text-text-secondary tabular-nums">
                {selection.some ? `${selection.selected.length} çift seçili` : `${fmtInt(linkable.length)} çift`}
              </span>
              {selection.some && (
                <Button size="sm" className="ml-auto" disabled={busy} onClick={() => link(linkable.filter((c) => selection.has(pairKey(c))), "CORROBORATES")}>
                  Seçilenleri doğrular olarak bağla <Kbd>D</Kbd>
                </Button>
              )}
            </SelectionBar>
          )}
        </>
      }
      list={
        <>
          {result && <LinkResult result={result} claims={claims.data ?? []} onDismiss={() => setResult(null)} />}
          {source.loading && !source.data && <SkeletonRows count={8} className="px-4 md:pl-8" />}
          {source.error && (
            <div className="p-4 md:pl-8">
              <ErrorState error={source.error} onRetry={source.reload} />
            </div>
          )}
          {source.data && rows.length === 0 && (
            <div className="px-4 md:pl-8">
              <EmptyState {...EMPTY[tab]} />
            </div>
          )}
          <ol>
            {rows.map((row, i) => (
              <ListRow
                key={row.key}
                id={`aday-${i}`}
                active={i === index}
                label={row.type === "pair" ? firstLine(row.data.claim_a.text) : firstLine(row.data.claim_text)}
                onOpen={() => {
                  setCurrentKey(row.key);
                  setOpened(true);
                }}
                lead={
                  tab === "pairs" ? (
                    <Checkbox checked={selection.has(row.key)} onCheckedChange={(on) => selection.toggle(row.key, on)} aria-label={`Çifti seç: ${firstLine(row.type === "pair" ? row.data.claim_a.text : "", 60)}`} />
                  ) : undefined
                }
              >
                <RowBody row={row} />
              </ListRow>
            ))}
          </ol>
        </>
      }
      detail={
        !current ? (
          <p className="px-8 py-10 text-text-secondary">{source.loading ? "Yükleniyor…" : "Gösterilecek aday yok."}</p>
        ) : current.type === "pair" ? (
          <PairDetail
            key={current.key}
            candidate={current.data}
            busy={busy}
            onLink={(kind) => link([current.data], kind)}
            onCloseDuplicate={() => closeDuplicate(current.data)}
          />
        ) : (
          <ObservationDetail key={current.key} candidate={current.data} busy={busy} onPromote={() => promote(current.data)} />
        )
      }
    />
  );
}

/** Puanın bugünkü ve bağdan sonraki hâli. */
function Shift({ from, to }: { from: number | null; to: number | null }) {
  if (from == null || to == null) return null;
  const crosses = from < SUPPORTED_THRESHOLD && to >= SUPPORTED_THRESHOLD;
  return (
    <span className="font-display whitespace-nowrap tabular-nums">
      <span className="text-text-tertiary">{fmtScore(from)} → </span>
      <span className={crosses ? "font-semibold text-confidence-supported-text" : "text-foreground"}>{fmtScore(to)}</span>
    </span>
  );
}

function RowBody({ row }: { row: Row }) {
  const [first, second, meta, from, to] =
    row.type === "pair"
      ? [
          row.data.claim_a.text,
          row.data.claim_b.text,
          row.data.kind === "CORROBORATION" ? `${row.data.claim_a.source_name} ve ${row.data.claim_b.source_name}` : `${KIND_LABEL[row.data.kind]}: ${row.data.claim_a.source_name}`,
          row.data.claim_a.confidence,
          row.data.projected_a,
        ]
      : [row.data.claim_text, row.data.observation_text, `${row.data.claim_source_name ?? "Kaynak yok"} ve ${row.data.suggested_source_name ?? row.data.observation_host ?? "çözülemeyen kaynak"}`, row.data.claim_confidence, row.data.projected_confidence];
  return (
    <span className="flex items-start gap-4">
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 leading-snug wrap-anywhere">{firstLine(first)}</span>
        <span className="mt-0.5 line-clamp-2 leading-snug wrap-anywhere text-text-secondary">{firstLine(second)}</span>
        <span className="mt-1 block truncate text-sm text-text-tertiary">{meta}</span>
      </span>
      <Shift from={from} to={to} />
    </span>
  );
}

function Reasons({ reasons, overlap }: { reasons: string[]; overlap: number }) {
  return (
    <section>
      <h3 className="section-title mb-3">Neden aynı olay olabilir?</h3>
      <ProvenanceBlock type="SYSTEM_INFERENCE">
        <ul className="flex flex-col gap-1.5 text-text-secondary">
          {reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        <p className="mt-2 text-sm text-text-tertiary">
          Ortak ayırt edici terim oranı {fmtScore(overlap)}.
        </p>
      </ProvenanceBlock>
    </section>
  );
}

/** İki iddia karşı karşıya: her birinin kaynağı ötekinin bağımsız tanığı olur. Noktalı kol öneridir,
 * kesik kenarlı dolgu bağ kurulursa gelecek paydır. */
function Karsilikli({ candidate, linkable }: { candidate: CorroborationCandidate; linkable: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const sides = [
    { claim: candidate.claim_a, projected: linkable ? candidate.projected_a : null, id: "a" },
    { claim: candidate.claim_b, projected: linkable ? candidate.projected_b : null, id: "b" },
  ];
  const basis = useBasis(sides.map((s) => s.claim));
  return (
    <div ref={root} className="relative grid grid-cols-2 gap-x-16 sm:gap-x-24">
      {sides.map(({ claim, projected, id }) => (
        <div key={id} className={cn("flex min-w-0 flex-col gap-4 xl:flex-row", id === "a" ? "items-end xl:flex-row-reverse xl:items-start xl:text-right" : "items-start")}>
          <Savak
            kol={id}
            confidence={claim.confidence}
            basis={basis.get(claim.id)}
            after={sonrasi(basis.get(claim.id), claim.confidence, projected)}
            contradicted={claim.knowledge_state === "CONTRADICTED"}
            className="h-52 w-14 rounded-md"
          />
          <div className={cn("min-w-0 flex-1", id === "a" && "max-xl:self-start")}>
            <p className="text-3xl leading-none font-medium whitespace-nowrap tabular-nums">
              {fmtScore(projected ?? claim.confidence)}
            </p>
            <p className="mt-1.5 text-sm text-text-tertiary tabular-nums">{projected != null ? `bağlarsan, şimdi ${fmtScore(claim.confidence)}` : CONFIDENCE_LABEL_TR[claim.knowledge_state]}</p>
            <Link href={`/claims/view?id=${encodeURIComponent(claim.id)}`} className="mt-3 block leading-snug text-pretty wrap-anywhere hover:underline hover:decoration-line-strong hover:underline-offset-3">
              {firstLine(claim.text)}
            </Link>
            <p className="mt-1.5 text-sm text-text-tertiary">
              {claim.source_name}, {fmtDate(claim.valid_from)}
            </p>
          </div>
        </div>
      ))}
      {linkable && (
        <Akis
          kap={root}
          kollar={[
            { from: "a/source_quality", to: "b/independence", color: "var(--bagimsiz)", colorFrom: "var(--kaynak)", dotted: true, w: 7 },
            { from: "a/independence", to: "b/source_quality", color: "var(--kaynak)", colorFrom: "var(--bagimsiz)", dotted: true, w: 7 },
          ]}
        />
      )}
    </div>
  );
}

function PairDetail({
  candidate,
  busy,
  onLink,
  onCloseDuplicate,
}: {
  candidate: CorroborationCandidate;
  busy: boolean;
  onLink: (kind: "CORROBORATES" | "CONTRADICTS") => void;
  onCloseDuplicate: () => void;
}) {
  const linkable = candidate.kind === "CORROBORATION";
  const duplicate = candidate.kind === "SAME_SOURCE_DUPLICATE" || candidate.kind === "SHARED_ROOT";
  return (
    <DetailPane
      actions={
        <>
          {linkable && (
            <Button disabled={busy} onClick={() => onLink("CORROBORATES")}>
              Birbirini doğruluyor <Kbd>D</Kbd>
            </Button>
          )}
          {duplicate && (
            <ConfirmButton size="default" variant="secondary" onConfirm={onCloseDuplicate} confirmLabel="Eski iddianın geçerliliği sonlanacak, kayıt duracak." confirmAction="Yinelemeyi kapat">
              Yinelemeyi kapat
            </ConfirmButton>
          )}
          {/* Bağımsızlık yalnız doğrulamanın koşulu: bir kaynak kendisiyle de çelişebilir. */}
          <ConfirmButton size="default" onConfirm={() => onLink("CONTRADICTS")} confirmLabel="İki iddia da çelişkili olacak." confirmAction="Çelişki kur">
            Çelişiyorlar
          </ConfirmButton>
        </>
      }
    >
      <h2 className="font-display text-xl font-medium max-lg:pr-10">
        {linkable ? "Bu iki iddia aynı şeyi mi söylüyor?" : KIND_LABEL[candidate.kind]}
      </h2>
      {!linkable && (
        <p className="-mt-4 max-w-prose leading-relaxed text-text-secondary">
          Bu çift birbirini doğrulayamaz: kaynaklar bağımsız değil, ikisi tek kaynak sayılır.
          {duplicate && " Aynı haberin iki kaydıysa yinelemeyi kapatabilirsin."}
        </p>
      )}
      <Karsilikli candidate={candidate} linkable={linkable} />
      <Reasons reasons={candidate.reasons} overlap={candidate.rare_overlap} />
    </DetailPane>
  );
}

function ObservationDetail({ candidate, busy, onPromote }: { candidate: ObservationCorroborationCandidate; busy: boolean; onPromote: () => void }) {
  const body = restLines(candidate.observation_text);
  const root = useRef<HTMLDivElement>(null);
  const basis = useBasis(candidate.claim_confidence != null ? [{ id: candidate.claim_id, confidence: candidate.claim_confidence }] : []);
  return (
    <DetailPane
      actions={
        candidate.suggested_source_id ? (
          <ConfirmButton
            size="default"
            onConfirm={() => (busy ? undefined : onPromote())}
            confirmLabel="Yeni bir iddia oluşacak; iddia silinemez."
            confirmAction="Terfi ettir ve bağla"
          >
            Terfi ettir ve doğrulayan olarak bağla
          </ConfirmButton>
        ) : (
          <p className="text-text-secondary">
            Bu gözlemin kaynağı kayıtlı değil. Önce{" "}
            <Link href="/sources" className="link">
              Kaynaklar
            </Link>{" "}
            sayfasından {candidate.observation_host ?? "kaynağı"} ekle.
          </p>
        )
      }
    >
      <h2 className="font-display text-xl font-medium max-lg:pr-10">Bekleyen bir gözlem bu iddiayı doğrulayabilir</h2>
      <div ref={root} className="relative grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-14 sm:gap-x-20">
        <section data-kol="gozlem" className="min-w-0 self-start">
          <h3 className="field-label mb-1.5">Bekleyen gözlem</h3>
          <p className="leading-snug text-pretty wrap-anywhere">{firstLine(candidate.observation_text)}</p>
          <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-text-tertiary">
            {candidate.suggested_source_name ?? candidate.observation_host ?? "Kaynağı çözülemedi"}
            {candidate.observation_url && (
              <a href={candidate.observation_url} target="_blank" rel="noreferrer noopener" className="link inline-flex items-center gap-1">
                Sayfayı aç
                <ExternalLink aria-hidden className="size-3" />
              </a>
            )}
            {candidate.observation_dismissed && <span className="text-priority-medium-text">Daha önce elenmişti</span>}
          </p>
        </section>
        <section className="flex min-w-0 items-start gap-4 max-sm:flex-col">
          {candidate.claim_confidence != null && (
            <Savak
              kol="iddia"
              confidence={candidate.claim_confidence}
              basis={basis.get(candidate.claim_id)}
              after={sonrasi(basis.get(candidate.claim_id), candidate.claim_confidence, candidate.projected_confidence)}
              contradicted={candidate.claim_knowledge_state === "CONTRADICTED"}
              className="h-52 w-14 rounded-md"
            />
          )}
          <div className="min-w-0 flex-1">
            <h3 className="field-label mb-1.5">İddia</h3>
            <p className="text-3xl leading-none font-medium tabular-nums">{fmtScore(candidate.projected_confidence ?? candidate.claim_confidence)}</p>
            {candidate.projected_confidence != null && <p className="mt-1.5 text-sm text-text-tertiary tabular-nums">doğruluyorsa, şimdi {fmtScore(candidate.claim_confidence)}</p>}
            <Link href={`/claims/view?id=${encodeURIComponent(candidate.claim_id)}`} className="mt-3 block leading-snug text-pretty wrap-anywhere hover:underline hover:decoration-line-strong hover:underline-offset-3">
              {firstLine(candidate.claim_text)}
            </Link>
            <p className="mt-1.5 text-sm text-text-tertiary">{candidate.claim_source_name}</p>
          </div>
        </section>
        {candidate.projected_confidence != null && <Akis kap={root} kollar={[{ from: "gozlem", to: "iddia/independence", color: "var(--bagimsiz)", colorFrom: "var(--kaynak)", dotted: true, w: 7 }]} />}
      </div>
      <section>
        <h3 className="field-label mb-1.5">Gözlemin metni</h3>
        {body && <RawText className="max-h-64 overflow-y-auto">{body}</RawText>}
      </section>
      <Reasons reasons={candidate.reasons} overlap={candidate.rare_overlap} />
    </DetailPane>
  );
}

/** Bir iddia aynı turda birden çok çifte girebilir; doğru okuma ilk `before` ile son `after`tır. */
function netChanges(linked: ClaimLinkBatchResult["results"]) {
  const byClaim = new Map<string, { id: string; before: number; after: number; state: string }>();
  for (const r of linked) {
    for (const id of Object.keys(r.confidence_after)) {
      const seen = byClaim.get(id);
      byClaim.set(id, { id, before: seen?.before ?? r.confidence_before[id] ?? 0, after: r.confidence_after[id] ?? 0, state: r.state_after[id] });
    }
  }
  return [...byClaim.values()];
}

function LinkResult({ result, claims, onDismiss }: { result: ClaimLinkBatchResult; claims: Claim[]; onDismiss: () => void }) {
  const changes = netChanges(result.results.filter((r) => r.status === "LINKED"));
  const refused = result.results.filter((r) => r.status === "SKIPPED");
  return (
    <div role="status" className="tas mx-2 mb-3 max-h-72 overflow-y-auto p-4 md:mx-5 lg:mr-0">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="section-title">
          {fmtInt(result.linked)} bağ kuruldu{result.skipped > 0 && `, ${result.skipped} çift reddedildi`}
        </h3>
        <button type="button" onClick={onDismiss} className="link text-sm text-text-secondary">
          Kapat
        </button>
      </div>
      <ul className="mt-2 flex flex-col gap-1">
        {changes.map((c) => (
          <li key={c.id} className="flex items-baseline gap-x-3 text-sm">
            <Link href={`/claims/view?id=${encodeURIComponent(c.id)}`} className="min-w-0 flex-1 truncate hover:underline hover:underline-offset-3">
              {firstLine(claims.find((x) => x.id === c.id)?.text ?? "") || "İddiayı aç"}
            </Link>
            <Shift from={c.before} to={c.after} />
            <span className="text-text-secondary">{statusLabel("knowledge", c.state)}</span>
          </li>
        ))}
        {refused.map((r) => (
          <li key={`${r.claim_a_id}-${r.claim_b_id}`} className="text-sm leading-relaxed text-text-secondary">
            {r.message}
          </li>
        ))}
      </ul>
    </div>
  );
}

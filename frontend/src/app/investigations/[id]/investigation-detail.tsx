"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { api } from "@/lib/api";
import { errText, fileName, fmtDateTime, fmtInt, hostOf } from "@/lib/format";
import { statusLabel } from "@/lib/labels";
import { useApi } from "@/lib/use-api";
import type { EntityGraphData, Hypothesis, HypothesisEvidenceLink, InvestigationStatus } from "@/lib/types";
import { Columns, Page, PageHeader, Section } from "@/components/desk/page";
import { AddFindingDialog } from "@/components/forms/add-finding-dialog";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { HypothesisEvidenceDialog } from "@/components/forms/hypothesis-evidence-dialog";
import { InvestigationNarrative } from "@/components/forms/investigation-narrative";
import { InvestigationScope } from "@/components/forms/investigation-scope";
import { WorkflowRail } from "@/components/forms/workflow-rail";
import { AchMatrix } from "@/components/pivot/ach-matrix";
import { ReportExport } from "@/components/pivot/report-export";
import { DosyaAkisi } from "@/components/havza/dosya-akisi";
import { KimeBagli } from "@/components/havza/kime-bagli";
import { ConfidenceBadge } from "@/components/provenance/confidence";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { SkeletonDetail } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";

const TRANSITIONS: Record<InvestigationStatus, { to: InvestigationStatus; label: string }[]> = {
  OPEN: [
    { to: "ACTIVE", label: "Araştırmaya başla" },
    { to: "ARCHIVED", label: "Arşivle" },
  ],
  ACTIVE: [
    { to: "RESOLVED", label: "Sonuca vardım" },
    { to: "PAUSED", label: "Duraklat" },
    { to: "ARCHIVED", label: "Arşivle" },
  ],
  PAUSED: [
    { to: "ACTIVE", label: "Sürdür" },
    { to: "ARCHIVED", label: "Arşivle" },
  ],
  RESOLVED: [
    { to: "CLOSED", label: "Kapat" },
    { to: "ACTIVE", label: "Yeniden aç" },
    { to: "ARCHIVED", label: "Arşivle" },
  ],
  CLOSED: [{ to: "ARCHIVED", label: "Arşivle" }],
  ARCHIVED: [],
};

// Kapanan ve arşivlenen soruşturma geri açılamaz; bu iki geçiş onay ister.
const FINAL: Partial<Record<InvestigationStatus, { note: string; action: string }>> = {
  CLOSED: { note: "Bulgular doğrulanmış sayılır, kayıt bir daha değişmez.", action: "Soruşturmayı kapat" },
  ARCHIVED: { note: "Kayıt bir daha değişmez, yeniden açılamaz.", action: "Soruşturmayı arşivle" },
};

const recordLink = "hover:underline hover:decoration-line-strong hover:underline-offset-3";

export function InvestigationDetail({ investigationId }: { investigationId: string }) {
  const toast = useToast();
  // Zincirin ara adımları (kaynak, gözlem, iddia, kanıt) kapsamdan türetilir, ayrıca girilmez.
  const { data: ws, error, reload } = useApi(() => api.investigations.workspace(investigationId), [investigationId]);
  const findings = useApi(() => api.investigations.findings(investigationId), [investigationId]);
  const [transitioning, setTransitioning] = useState(false);
  const graph = useApi(() => api.entities.graph(), []);
  // Kanıt bağları değişince matris ve hipotez satırları da tazelenir.
  const revision = JSON.stringify((ws?.hypotheses ?? []).map((h) => [h.id, h.status])) + (ws?.evidence.length ?? 0);
  const links = useApi(
    async () => new Map(await Promise.all((ws?.hypotheses ?? []).map(async (h) => [h.id, await api.investigations.hypothesisEvidence(h.id)] as const))),
    [revision]
  );
  const belgeHipotez = useMemo(() => {
    const m = new Map<string, { hypothesis: string; against: boolean }[]>();
    links.data?.forEach((list, hypothesis) => list.forEach((l) => m.set(l.evidence_id, [...(m.get(l.evidence_id) ?? []), { hypothesis, against: l.stance !== "SUPPORTS" }])));
    return m;
  }, [links.data]);
  /** Kapsamdaki kayıtlar ve bir adım komşuları. */
  const net = useMemo<EntityGraphData | null>(() => {
    if (!ws || !graph.data) return null;
    const scope = new Set([...ws.scope.entities, ...ws.scope.events].map((x) => x.id));
    const edges = graph.data.edges.filter((e) => scope.has(e.source) || scope.has(e.target));
    const ids = new Set(edges.flatMap((e) => [e.source, e.target]));
    return edges.length ? { edges, nodes: graph.data.nodes.filter((n) => ids.has(n.id)) } : null;
  }, [ws, graph.data]);

  function reloadAll() {
    reload();
    links.reload();
    findings.reload();
  }

  async function transition(to: InvestigationStatus) {
    setTransitioning(true);
    try {
      await api.investigations.transition(investigationId, to);
      toast(`Soruşturmanın durumu: ${statusLabel("investigation", to)}.`, "success");
      reloadAll();
    } catch (err) {
      toast(errText(err, "Durum değiştirilemedi."), "error");
    } finally {
      setTransitioning(false);
    }
  }

  if (error && !ws) return <Page><ErrorState error={error} onRetry={reloadAll} /></Page>;
  if (!ws) return <SkeletonDetail />;

  const inv = ws.investigation;
  const readOnly = inv.status === "CLOSED" || inv.status === "ARCHIVED";
  const needsConclusion = inv.status === "RESOLVED" && !inv.conclusion;

  return (
    <Page>
      <PageHeader
        back={{ href: "/investigations", label: "Soruşturmalar" }}
        record={inv.title}
        title={inv.research_question}
        lead={
          <>
            {inv.title}. {statusLabel("investigation", inv.status)}
            {inv.concluded_at && `, ${fmtDateTime(inv.concluded_at)} tarihinde sonuca varıldı`}.
          </>
        }
        actions={TRANSITIONS[inv.status].map((t, i) => {
          const final = FINAL[t.to];
          const blocked = t.to === "CLOSED" && needsConclusion;
          return final ? (
            <ConfirmButton key={t.to} size="default" variant={i === 0 ? "secondary" : "ghost"} disabled={transitioning || blocked} confirmLabel={final.note} confirmAction={final.action} onConfirm={() => transition(t.to)}>
              {t.label}
            </ConfirmButton>
          ) : (
            <Button key={t.to} variant={i === 0 ? "default" : "outline"} disabled={transitioning} onClick={() => transition(t.to)}>
              {t.label}
            </Button>
          );
        })}
      />
      {readOnly && (
        <p className="max-w-2xl rounded-lg bg-[#ffffff0f] px-4 py-3 leading-relaxed text-text-secondary">
          {inv.status === "CLOSED"
            ? "Bu soruşturma kapandı. Kapsamı, bulguları ve metni değişmez; bulguları doğrulanmış bilgi sayılıyor."
            : "Bu soruşturma arşivlendi. Kayıt olduğu gibi duruyor, bulguları doğrulanmış sayılmadı."}
        </p>
      )}
      {needsConclusion && (
        <p className="max-w-2xl rounded-lg bg-[#ffffff0f] px-4 py-3 leading-relaxed">
          Kapatmadan önce{" "}
          <a href="#sonuc" className="link">
            sonucu yaz
          </a>
          .
        </p>
      )}
      <WorkflowRail steps={ws.steps} />

      <DosyaAkisi ws={ws} belgeHipotez={belgeHipotez}>
        <Section id="hipotezler" title="Hipotezler" count={ws.hypotheses.length} aside={!readOnly && <NewHypothesis investigationId={investigationId} onCreated={reloadAll} />}>
          {ws.hypotheses.length === 0 && <EmptyState title="Henüz hipotez yok" description="Sorunun olası cevaplarını yaz. En az ikisi olunca kanıtlar onları karşılaştırır." />}
          <ul className="-mt-2 divide-y divide-line">
            {ws.hypotheses.map((h) => (
              <HypothesisRow key={h.id} hypothesis={h} links={links.data?.get(h.id)} error={links.error} readOnly={readOnly} onChanged={reloadAll} />
            ))}
          </ul>
        </Section>
      </DosyaAkisi>

      {net && (
        <Section title="Kim kime bağlı" hint="Kapsamdaki kayıtlar ve komşuları. Kol ne kadar kalınsa ilişkiye o kadar güveniyorsun.">
          <KimeBagli data={net} initial={[...ws.scope.entities].sort((a, b) => (net.nodes.find((n) => n.id === b.id)?.degree ?? 0) - (net.nodes.find((n) => n.id === a.id)?.degree ?? 0))[0]?.id} />
        </Section>
      )}

      <Columns
        main={
          <>
            <AchMatrix investigationId={investigationId} revision={revision} readOnly={readOnly} onChanged={reloadAll} />

            <InvestigationNarrative
              id="analiz"
              investigationId={investigationId}
              field="analysis"
              value={inv.analysis}
              label="Analiz"
              placeholder="Kanıtlar ne söylüyor, hangi hipotez ayakta kaldı, hangi boşluk kapanmadı?"
              empty="Henüz yazılmadı. Sonuca nasıl vardığını buraya yaz; altı ay sonra dayanağı burada kalır."
              readOnly={readOnly}
              onSaved={reloadAll}
            />

            <Section
              id="bulgular"
              title="Bulgular"
              count={findings.data?.length ?? null}
              hint="Kapanışta doğrulanmış sayılacak iddialar."
              aside={!readOnly && <AddFindingDialog investigationId={investigationId} onAdded={reloadAll} />}
            >
              {findings.error && <ErrorState error={findings.error} onRetry={findings.reload} />}
              {findings.data?.length === 0 && <EmptyState title="Henüz bulgu yok" description="Soruyu cevaplayan iddiaları bulgu olarak işaretle." />}
              <ul className="-mt-3 divide-y divide-line">
                {findings.data?.map((f) => (
                  <li key={f.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2 py-3">
                    <Link href={`/claims/view?id=${encodeURIComponent(f.id)}`} className={`min-w-0 flex-1 basis-72 leading-snug text-pretty wrap-anywhere ${recordLink}`}>
                      {f.headline}
                    </Link>
                    <span className="flex flex-wrap items-center gap-3">
                      {f.validated && <Badge variant="secondary">Kapanışta doğrulandı</Badge>}
                      <ConfidenceBadge claimId={f.id} state={f.knowledge_state} confidence={f.confidence} />
                      {!readOnly && (
                        <ConfirmButton
                          size="xs"
                          variant="ghost"
                          aria-label={`Bulgulardan çıkar: ${f.headline}`}
                          confirmLabel="İddia silinmez."
                          confirmAction="Bulgulardan çıkar"
                          onConfirm={async () => {
                            await api.investigations.removeFinding(investigationId, f.id);
                            toast("İddia bulgulardan çıkarıldı.", "success");
                            reloadAll();
                          }}
                        >
                          Çıkar
                        </ConfirmButton>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </Section>

            <InvestigationNarrative
              id="sonuc"
              investigationId={investigationId}
              field="conclusion"
              value={inv.conclusion}
              label="Sonuç"
              placeholder="Sorunun cevabı ve bu cevaptan ne kadar emin olduğun."
              empty="Henüz yazılmadı. Soruşturma sonuç yazılmadan kapanmaz."
              readOnly={readOnly}
              onSaved={reloadAll}
            />

            <Section title="Rapor">
              <ReportExport investigationId={inv.id} />
            </Section>
          </>
        }
        side={
          <>
            <InvestigationScope investigationId={investigationId} scope={ws.scope} readOnly={readOnly} onChanged={reloadAll} />
            <Section id="gozlemler" title="Gözlemler" count={ws.observations.length}>
              {ws.observations.length === 0 && <p className="text-text-tertiary">Bu iddialar bir gözlemden gelmiyor, elle girilmiş.</p>}
              <CappedList
                items={ws.observations}
                render={(o) => (
                  <li key={o.id} className="py-2.5">
                    <Link href={`/observations?ids=${encodeURIComponent(o.id)}`} className={`block py-0.5 leading-snug text-pretty wrap-anywhere ${recordLink}`}>
                      {o.headline}
                    </Link>
                    {o.source_url && (
                      <a href={o.source_url} target="_blank" rel="noreferrer noopener" className="block truncate py-1 text-sm text-text-tertiary hover:text-foreground">
                        {hostOf(o.source_url)}
                      </a>
                    )}
                  </li>
                )}
              />
            </Section>
            <Section id="kanitlar" title="Kanıtlar" count={ws.evidence.length}>
              {ws.evidence.length === 0 && <p className="text-text-tertiary">Bu soruşturmanın iddialarına bağlı kanıt yok.</p>}
              <CappedList
                items={ws.evidence}
                render={(e) => (
                  <li key={`${e.id}-${e.stance}`} className="py-2.5">
                    <Link href={`/evidence?id=${encodeURIComponent(e.id)}`} className={`wrap-anywhere ${recordLink}`}>
                      {e.file_path ? fileName(e.file_path) : e.evidence_type}
                    </Link>
                    <span className="block text-sm text-text-tertiary">
                      {e.evidence_type}, iddiayı {e.stance === "CONTRADICTS" ? "çürütüyor" : "destekliyor"}
                    </span>
                  </li>
                )}
              />
            </Section>
          </>
        }
      />
    </Page>
  );
}

/** Uzun yan listeler ilk beş öğeyle açılır. */
function CappedList<T>({ items, render }: { items: T[]; render: (item: T) => React.ReactNode }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="-mt-2 divide-y divide-line">{(all ? items : items.slice(0, 5)).map(render)}</ul>
      {items.length > 5 && (
        <Button size="xs" variant="ghost" className="-ml-2 mt-1" onClick={() => setAll((v) => !v)}>
          {all ? "Kısalt" : `Kalan ${fmtInt(items.length - 5)} kaydı göster`}
        </Button>
      )}
    </>
  );
}

/** Hipotez ve durumunu belirleyen kanıtlar: "neden çürütüldü" sorusunun cevabı satırın altındadır. */
function HypothesisRow({ hypothesis, links, error, readOnly, onChanged }: { hypothesis: Hypothesis; links?: HypothesisEvidenceLink[]; error: Error | null; readOnly: boolean; onChanged: () => void }) {
  const toast = useToast();
  const changed = onChanged;
  return (
    <li data-kol={`hipotez/${hypothesis.id}`} className="-mx-4 px-4 py-3.5 sm:-mx-6 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <p className="min-w-0 flex-1 basis-72 leading-snug text-pretty wrap-anywhere">{hypothesis.text}</p>
        <div className="flex items-center gap-3">
          <Badge variant="secondary">{statusLabel("hypothesis", hypothesis.status)}</Badge>
          {!readOnly && <HypothesisEvidenceDialog hypothesisId={hypothesis.id} onLinked={changed} />}
        </div>
      </div>
      {error && <p className="mt-2 text-sm text-priority-critical-text">Bağlı kanıtlar okunamadı.</p>}
      {links && links.length === 0 && <p className="mt-1 text-sm text-text-tertiary">Henüz kanıtla tartılmadı.</p>}
      {links && links.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1">
          {links.map((l) => (
            <li key={l.evidence_id} className="flex flex-wrap items-center gap-x-3 text-sm text-text-secondary">
              <span className="min-w-0 wrap-anywhere">
                {l.file_path ? fileName(l.file_path) : l.evidence_type} {statusLabel("stance", l.stance)}
              </span>
              {!readOnly && (
                <ConfirmButton
                  size="icon-xs"
                  variant="ghost"
                  aria-label={`${l.evidence_type} kanıtını hipotezden ayır`}
                  confirmLabel="Kanıt silinmez."
                  confirmAction="Hipotezden ayır"
                  onConfirm={async () => {
                    await api.investigations.unlinkHypothesisEvidence(hypothesis.id, l.evidence_id);
                    toast("Kanıt hipotezden ayrıldı.", "success");
                    changed();
                  }}
                >
                  <X aria-hidden />
                </ConfirmButton>
              )}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function NewHypothesis(props: { investigationId: string; onCreated: () => void }) {
  return (
    <FormDialog
      trigger={
        <Button size="xs" variant="outline">
          Hipotez ekle
        </Button>
      }
      title="Yeni hipotez"
      description="Yanlışlanabilir bir cevap yaz: hangi kanıt çıkarsa bundan vazgeçerdin?"
    >
      <NewHypothesisBody {...props} />
    </FormDialog>
  );
}

function NewHypothesisBody({ investigationId, onCreated }: { investigationId: string; onCreated: () => void }) {
  const toast = useToast();
  const [text, setText] = useState("");
  return (
    <DialogForm
      submitLabel="Hipotezi ekle"
      busyLabel="Ekleniyor…"
      ready={!!text.trim()}
      onSubmit={async () => {
        await api.investigations.createHypothesis(investigationId, text.trim());
        toast("Hipotez eklendi.", "success");
        onCreated();
      }}
    >
      <Field id="hipotez-metin" label="Hipotez">
        <Textarea id="hipotez-metin" value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="Örnek: Kesintinin nedeni saldırı değil, bakım hatası." />
      </Field>
    </DialogForm>
  );
}

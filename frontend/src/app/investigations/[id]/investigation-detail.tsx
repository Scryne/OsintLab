"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
import { api } from "@/lib/api";
import { errText, fileName, fmtDateTime, fmtInt, fmtScore, hostOf } from "@/lib/format";
import { statusLabel } from "@/lib/labels";
import { useApi } from "@/lib/use-api";
import type { Hypothesis, InvestigationStatus, KnowledgeState } from "@/lib/types";
import { Columns, Page, PageHeader, Section } from "@/components/desk/page";
import { AddFindingDialog } from "@/components/forms/add-finding-dialog";
import { DialogForm, Field, FormDialog } from "@/components/forms/form-dialog";
import { HypothesisEvidenceDialog } from "@/components/forms/hypothesis-evidence-dialog";
import { InvestigationNarrative } from "@/components/forms/investigation-narrative";
import { InvestigationScope } from "@/components/forms/investigation-scope";
import { WorkflowRail } from "@/components/forms/workflow-rail";
import { AchMatrix } from "@/components/pivot/ach-matrix";
import { ReportExport } from "@/components/pivot/report-export";
import { ConfidenceBadge, ConfidenceDistribution, ConfidenceFilter } from "@/components/provenance/confidence";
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
  const [filter, setFilter] = useState<KnowledgeState | null>(null);
  const counts = useMemo(() => {
    const m: Partial<Record<KnowledgeState, number>> = {};
    for (const c of ws?.claims ?? []) m[c.knowledge_state] = (m[c.knowledge_state] ?? 0) + 1;
    return m;
  }, [ws]);

  function reloadAll() {
    reload();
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
  const claims = filter ? ws.claims.filter((c) => c.knowledge_state === filter) : ws.claims;
  const needsConclusion = inv.status === "RESOLVED" && !inv.conclusion;
  // Kanıt bağları değişince matris de tazelenir.
  const revision = JSON.stringify(ws.hypotheses.map((h) => [h.id, h.status])) + ws.evidence.length;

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
        <p className="max-w-2xl border-l-2 border-line-strong pl-3 leading-relaxed text-text-secondary">
          {inv.status === "CLOSED"
            ? "Bu soruşturma kapandı. Kapsamı, bulguları ve metni değişmez; bulguları doğrulanmış bilgi sayılıyor."
            : "Bu soruşturma arşivlendi. Kayıt olduğu gibi duruyor, bulguları doğrulanmış sayılmadı."}
        </p>
      )}
      {needsConclusion && (
        <p className="max-w-2xl border-l-2 border-line-strong pl-3 leading-relaxed">
          Kapatmadan önce{" "}
          <a href="#sonuc" className="link">
            sonucu yaz
          </a>
          .
        </p>
      )}
      <WorkflowRail steps={ws.steps} />

      <Columns
        main={
          <>
            <Section id="iddialar" title="İddialar" count={ws.claims.length}>
              {ws.claims.length === 0 ? (
                <EmptyState title="Henüz iddia yok" description="Kapsama bir varlık ya da olay ekle; hakkındaki iddialar buraya gelir." />
              ) : (
                <>
                  <ConfidenceDistribution claims={ws.claims} height={48} />
                  <div className="mt-4">
                    <ConfidenceFilter active={filter} counts={counts} onSelect={setFilter} />
                  </div>
                </>
              )}
              <ul className="mt-2 divide-y divide-line">
                {claims.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 py-3">
                    <span className="min-w-0 flex-1 basis-72">
                      <Link href={`/claims/view?id=${encodeURIComponent(c.id)}`} className={`leading-snug text-pretty break-words ${recordLink} ${c.superseded ? "text-text-secondary" : ""}`}>
                        {c.headline}
                      </Link>
                      {(c.is_finding || c.superseded) && (
                        <span className="mt-1 flex flex-wrap gap-x-3 text-[0.8125rem] text-text-tertiary">
                          {c.is_finding && <Badge>Bulgu</Badge>}
                          {c.superseded && <span>yerini daha yeni bir iddia aldı</span>}
                        </span>
                      )}
                    </span>
                    <ConfidenceBadge state={c.knowledge_state} confidence={c.confidence} />
                  </li>
                ))}
              </ul>
            </Section>

            <Section id="hipotezler" title="Hipotezler" count={ws.hypotheses.length} aside={!readOnly && <NewHypothesis investigationId={investigationId} onCreated={reloadAll} />}>
              {ws.hypotheses.length === 0 && <EmptyState title="Henüz hipotez yok" description="Sorunun olası cevaplarını yaz. En az ikisi olunca kanıtlar onları karşılaştırır." />}
              <ul className="-mt-3 divide-y divide-line">
                {ws.hypotheses.map((h) => (
                  <HypothesisRow key={h.id} hypothesis={h} revision={revision} readOnly={readOnly} onChanged={reloadAll} />
                ))}
              </ul>
            </Section>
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
                    <Link href={`/claims/view?id=${encodeURIComponent(f.id)}`} className={`min-w-0 flex-1 basis-72 leading-snug text-pretty break-words ${recordLink}`}>
                      {f.headline}
                    </Link>
                    <span className="flex flex-wrap items-center gap-3">
                      {f.validated && <Badge variant="secondary">Kapanışta doğrulandı</Badge>}
                      <ConfidenceBadge state={f.knowledge_state} confidence={f.confidence} />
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
          </>
        }
        side={
          <>
            <InvestigationScope investigationId={investigationId} scope={ws.scope} readOnly={readOnly} onChanged={reloadAll} />
            <Section id="kaynaklar" title="Kaynaklar" count={ws.sources.length}>
              {ws.sources.length === 0 && <p className="text-text-tertiary">Kapsamdaki iddiaların kaynakları burada listelenir.</p>}
              <ul className="-mt-2 divide-y divide-line">
                {ws.sources.map((s) => (
                  <li key={s.id} className="flex items-baseline justify-between gap-3 py-2.5">
                    <Link href={`/sources/${s.id}`} className={`min-w-0 break-words ${recordLink}`}>
                      {s.name}
                    </Link>
                    <span className="shrink-0 text-[0.8125rem] text-text-tertiary tabular-nums">güvenilirlik {fmtScore(s.reliability)}</span>
                  </li>
                ))}
              </ul>
            </Section>
            <Section id="gozlemler" title="Gözlemler" count={ws.observations.length}>
              {ws.observations.length === 0 && <p className="text-text-tertiary">Bu iddialar bir gözlemden gelmiyor, elle girilmiş.</p>}
              <CappedList
                items={ws.observations}
                render={(o) => (
                  <li key={o.id} className="py-2.5">
                    <Link href={`/observations?ids=${encodeURIComponent(o.id)}`} className={`leading-snug text-pretty break-words ${recordLink}`}>
                      {o.headline}
                    </Link>
                    {o.source_url && (
                      <a href={o.source_url} target="_blank" rel="noreferrer noopener" className="block truncate text-[0.8125rem] text-text-tertiary hover:text-foreground">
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
                    <Link href={`/evidence?id=${encodeURIComponent(e.id)}`} className={`break-words ${recordLink}`}>
                      {e.file_path ? fileName(e.file_path).replace(/^[0-9a-f]{16}-/, "") : e.evidence_type}
                    </Link>
                    <span className="block text-[0.8125rem] text-text-tertiary">
                      {e.evidence_type}, iddiayı {e.stance === "CONTRADICTS" ? "çürütüyor" : "destekliyor"}
                    </span>
                  </li>
                )}
              />
            </Section>
            <Section title="Rapor">
              <ReportExport investigationId={inv.id} />
            </Section>
          </>
        }
      />
    </Page>
  );
}

/** Uzun yan listeler ilk sekiz öğeyle açılır. */
function CappedList<T>({ items, render }: { items: T[]; render: (item: T) => React.ReactNode }) {
  const [all, setAll] = useState(false);
  return (
    <>
      <ul className="-mt-2 divide-y divide-line">{(all ? items : items.slice(0, 8)).map(render)}</ul>
      {items.length > 8 && (
        <Button size="xs" variant="ghost" className="-ml-2 mt-1" onClick={() => setAll((v) => !v)}>
          {all ? "Kısalt" : `Kalan ${fmtInt(items.length - 8)} kaydı göster`}
        </Button>
      )}
    </>
  );
}

/** Hipotez ve durumunu belirleyen kanıtlar: "neden çürütüldü" sorusunun cevabı satırın altındadır. */
function HypothesisRow({ hypothesis, revision, readOnly, onChanged }: { hypothesis: Hypothesis; revision: string; readOnly: boolean; onChanged: () => void }) {
  const toast = useToast();
  const { data: links, error, reload } = useApi(() => api.investigations.hypothesisEvidence(hypothesis.id), [hypothesis.id, revision]);
  const changed = () => {
    reload();
    onChanged();
  };
  return (
    <li className="py-3.5">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <p className="min-w-0 flex-1 basis-72 leading-snug text-pretty break-words">{hypothesis.text}</p>
        <div className="flex items-center gap-3">
          <Badge variant="secondary">{statusLabel("hypothesis", hypothesis.status)}</Badge>
          {!readOnly && <HypothesisEvidenceDialog hypothesisId={hypothesis.id} onLinked={changed} />}
        </div>
      </div>
      {error && <p className="mt-2 text-[0.8125rem] text-priority-critical-text">Bağlı kanıtlar okunamadı.</p>}
      {links && links.length === 0 && <p className="mt-1 text-[0.8125rem] text-text-tertiary">Henüz kanıtla tartılmadı.</p>}
      {links && links.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1">
          {links.map((l) => (
            <li key={l.evidence_id} className="flex flex-wrap items-center gap-x-3 text-[0.8125rem] text-text-secondary">
              <span className="min-w-0 break-words">
                {l.file_path ? fileName(l.file_path).replace(/^[0-9a-f]{16}-/, "") : l.evidence_type} {statusLabel("stance", l.stance)}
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

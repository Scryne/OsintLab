"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { errText, fmtInt, fmtRelative, fmtScore } from "@/lib/format";
import { entityTypeLabel } from "@/lib/labels";
import { useApi } from "@/lib/use-api";
import { Page, PageHeader } from "@/components/desk/page";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";

export default function SameAsQueuePage() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi(() => api.entities.pendingSameAs(), []);
  const [busy, setBusy] = useState<string | null>(null);

  async function resolve(a: string, b: string, action: "confirm" | "reject") {
    setBusy(a + b);
    try {
      if (action === "confirm") await api.entities.confirmSameAs(a, b);
      else await api.entities.rejectSameAs(a, b);
      toast(action === "confirm" ? "İki kayıt aynı varlık olarak bağlandı." : "Kayıtlar farklı varlık sayıldı.", "success");
      reload();
    } catch (err) {
      toast(errText(err, "Karar kaydedilemedi."), "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Page narrow>
      <PageHeader
        title={!data ? "Olası Eşleşmeler" : data.length ? `${fmtInt(data.length)} varlık çifti aynı olabilir` : "Onay bekleyen eşleşme yok"}
        lead="Onayladığın çift aynı varlık sayılır ve birinin iddiaları ötekinde de görünür. Kayıtlar birleştirilmez, ikisi de durur."
      />
      {loading && !data && <SkeletonRows count={4} />}
      {error && <ErrorState error={error} onRetry={reload} />}
      {data?.length === 0 && (
        <EmptyState
          title="Burada karar yok"
          description="Bir varlığın sayfasındaki Olası eşleşmeler bölümünden aday önerebilir ya da eşleşmeyi elle kurabilirsin."
          action={
            <Button size="sm" variant="outline" nativeButton={false} render={<Link href="/entities" />}>
              Varlıklara git
            </Button>
          }
        />
      )}
      {data && data.length > 0 && (
        <ul className="divide-y divide-line border-y border-line">
          {data.map((p) => (
            <li key={p.entity_a_id + p.entity_b_id} className="grid items-center gap-x-8 gap-y-3 py-4 md:grid-cols-[1fr_1fr_auto]">
              {[
                { id: p.entity_a_id, name: p.entity_a_name, type: p.entity_a_type },
                { id: p.entity_b_id, name: p.entity_b_name, type: p.entity_b_type },
              ].map((e, i) => (
                <div key={e.id} className="min-w-0">
                  <Link href={`/entities/${e.id}`} className="text-base font-medium break-words hover:underline hover:decoration-line-strong hover:underline-offset-3">
                    {e.name}
                  </Link>
                  <p className="text-[0.8125rem] text-text-tertiary tabular-nums">
                    {entityTypeLabel(e.type)}
                    {i === 1 && `, ad benzerliği ${fmtScore(p.confidence)}, ${fmtRelative(p.created_at)} önerildi`}
                  </p>
                </div>
              ))}
              <div className="flex flex-wrap items-center gap-2">
                <ConfirmButton variant="secondary" confirmLabel="İki kayıt aynı varlık sayılacak." confirmAction="Aynı olduğunu onayla" onConfirm={() => resolve(p.entity_a_id, p.entity_b_id, "confirm")}>
                  Aynı varlık
                </ConfirmButton>
                <Button size="sm" variant="outline" disabled={busy === p.entity_a_id + p.entity_b_id} onClick={() => resolve(p.entity_a_id, p.entity_b_id, "reject")}>
                  Farklı
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/api";
import { errText, fmtInt, fmtRelative, fmtScore } from "@/lib/format";
import { entityTypeLabel } from "@/lib/labels";
import { useApi } from "@/lib/use-api";
import { Page, PageHeader } from "@/components/desk/page";
import { Profil } from "@/components/havza/profil";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/utils";

export default function SameAsQueuePage() {
  const toast = useToast();
  const { data, error, loading, reload } = useApi(() => api.entities.pendingSameAs(), []);
  const claims = useApi(() => api.claims.list(), []);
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
        <ul className="flex flex-col gap-5">
          {data.map((p) => {
            const key = p.entity_a_id + p.entity_b_id;
            const side = (id: string, name: string, type: string, right: boolean) => {
              const own = claims.data?.filter((c) => c.about_entity_id === id);
              return (
                <div className={cn("tas relative z-10 min-w-0 rounded-xl p-5", right && "md:text-right")}>
                  <Link href={`/entities/${id}`} className="text-lg font-medium text-pretty wrap-anywhere hover:underline hover:decoration-line-strong hover:underline-offset-3">
                    {name}
                  </Link>
                  <p className="text-sm text-text-tertiary tabular-nums">
                    {entityTypeLabel(type)}
                    {own && `, ${fmtInt(own.length)} iddia`}
                  </p>
                  {!!own?.length && <Profil claims={own} className={cn("mt-4 h-12", right && "md:justify-end")} />}
                </div>
              );
            };
            return (
              <li key={key} className="panel p-4 sm:p-6">
                <div className="grid gap-y-3 md:grid-cols-[minmax(0,1fr)_13rem_minmax(0,1fr)]">
                  {side(p.entity_a_id, p.entity_a_name, p.entity_a_type, false)}
                  {/* Noktalı kol: sistemin önerisi. Karar verilince bağ kurulur. */}
                  <div className="relative py-2 text-center md:self-stretch md:py-0">
                    <span aria-hidden className="absolute inset-x-0 top-1/2 border-t-4 border-dotted border-(--yatak) max-md:inset-x-auto max-md:inset-y-0 max-md:top-0 max-md:left-6 max-md:border-t-0 max-md:border-l-4" />
                    <p className="flex h-full flex-col justify-between gap-4 max-md:pl-12 max-md:text-left">
                      <span className="text-2xl font-medium tabular-nums">{fmtScore(p.confidence)}</span>
                      <span className="text-sm text-text-tertiary">
                        ad benzerliği
                        <br />
                        {fmtRelative(p.created_at)} önerildi
                      </span>
                    </p>
                  </div>
                  {side(p.entity_b_id, p.entity_b_name, p.entity_b_type, true)}
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2 md:justify-center">
                  <ConfirmButton size="default" variant="secondary" confirmLabel="İki kayıt aynı varlık sayılacak." confirmAction="Aynı olduğunu onayla" onConfirm={() => resolve(p.entity_a_id, p.entity_b_id, "confirm")}>
                    Aynı varlık
                  </ConfirmButton>
                  <Button variant="outline" disabled={busy === key} onClick={() => resolve(p.entity_a_id, p.entity_b_id, "reject")}>
                    Farklı
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Page>
  );
}

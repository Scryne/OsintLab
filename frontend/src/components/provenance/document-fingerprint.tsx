"use client";

import Link from "next/link";
import { api } from "@/lib/api";
import { useApi } from "@/lib/use-api";
import { FingerprintLinkDialog } from "@/components/forms/fingerprint-link-dialog";
import { InjectionWarning } from "@/components/provenance/injection-warning";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Disclosure } from "@/components/ui/disclosure";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";

/** Belgenin üretildiği ortamın izi: kim, hangi araçla, ne zaman. Değerler güvenilmeyen veridir (Q22);
 * gösterilir, yorumlanmaz. */
export function DocumentFingerprint({ evidenceId }: { evidenceId: string }) {
  return (
    <Disclosure label="Belgenin izi" className="open-wide">
      <Fingerprint evidenceId={evidenceId} />
    </Disclosure>
  );
}

function Fingerprint({ evidenceId }: { evidenceId: string }) {
  const toast = useToast();
  const { data, error, loading, reload } = useApi(() => api.evidence.fingerprint(evidenceId), [evidenceId]);
  if (loading && !data) return <Skeleton className="h-24 w-full" />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  if (!data) return null;
  const empty = data.groups.every((g) => g.fields.length === 0);

  return (
    <div className="flex flex-col gap-4 pb-2">
      {empty && <p className="text-text-tertiary">Belgede üst veri yok; nerede üretildiğine dair bir iz taşımıyor.</p>}
      <InjectionWarning hits={data.injection_hits} />
      {data.groups
        .filter((g) => g.fields.length > 0)
        .map((g) => (
          <section key={g.key} className="untrusted rounded-md border border-line">
            <h4 className="field-label border-b border-line px-3 py-1.5">{g.label}</h4>
            <dl className="divide-y divide-line px-3">
              {g.fields.map((f) => {
                const links = data.links.filter((l) => l.field === f.field);
                return (
                  <div key={f.field} className="grid gap-x-4 gap-y-1 py-2 sm:grid-cols-[10rem_minmax(0,1fr)_auto]">
                    <dt className="font-mono text-xs text-text-tertiary">{f.field}</dt>
                    <dd className="min-w-0">
                      <span className="font-mono text-xs break-words">{f.value}</span>
                      {f.note && <span className="block text-[0.8125rem] text-text-secondary">{f.note}</span>}
                      {links.map((l) => (
                        <span key={l.entity_id} className="mt-1 flex flex-wrap items-center gap-2 text-[0.8125rem]">
                          <Link href={`/entities/${l.entity_id}`} className="link">
                            {l.entity_name}
                          </Link>
                          <ConfirmButton
                            size="xs"
                            variant="ghost"
                            aria-label={`${l.entity_name} bağını kaldır`}
                            confirmLabel="Varlık silinmez."
                            confirmAction="Bağı kaldır"
                            onConfirm={async () => {
                              await api.evidence.unlinkFingerprint(evidenceId, l.entity_id, l.field);
                              toast("Bağ kaldırıldı.", "success");
                              reload();
                            }}
                          >
                            Kaldır
                          </ConfirmButton>
                        </span>
                      ))}
                    </dd>
                    {f.linkable && links.length === 0 && (
                      <dd>
                        <FingerprintLinkDialog evidenceId={evidenceId} field={f.field} value={f.value} onLinked={reload} />
                      </dd>
                    )}
                  </div>
                );
              })}
            </dl>
          </section>
        ))}
    </div>
  );
}

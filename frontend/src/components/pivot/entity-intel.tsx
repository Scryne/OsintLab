"use client";

import { api } from "@/lib/api";
import { errText } from "@/lib/format";
import { useApi } from "@/lib/use-api";
import { Section } from "@/components/desk/page";
import { EnrichmentPanel } from "@/components/pivot/enrichment-panel";
import { SelectorChip } from "@/components/pivot/selector-chip";
import { DorkList, ToolLinks } from "@/components/pivot/tool-links";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";

/** Varlığın altyapısı ve dış kaynaklar. Kurum modülleri bir ada bakar, sonuçları adaydır; önerilen
 * bir seçici ancak analist bağlayınca varlığa eklenir. */
export function EntityIntel({ entityId, name }: { entityId: string; name: string }) {
  const toast = useToast();
  const { data: selectors, error, loading, reload } = useApi(() => api.selectors.forEntity(entityId), [entityId]);

  async function suggest(_kind: string, value: string) {
    try {
      const sel = await api.selectors.create(value, `${name} için öneriden eklendi`);
      await api.selectors.linkEntity(sel.id, entityId, "Wikidata önerisi, kullanıcı onayladı");
      toast(`${value}, ${name} varlığına bağlandı.`, "success");
      reload();
    } catch (err) {
      toast(errText(err, "Seçici bağlanamadı."), "error");
    }
  }

  return (
    <div className="flex flex-col gap-10">
      <Section title="Bağlı seçiciler" count={selectors?.length ?? null}>
        {loading && !selectors && <SkeletonRows count={2} />}
        {error && <ErrorState error={error} onRetry={reload} />}
        {selectors?.length === 0 && <EmptyState title="Bağlı altyapı yok" description="Bir seçicinin sayfasındaki varlık bağlarından ya da aşağıdaki Wikidata önerisinden bağlayabilirsin." />}
        <div className="flex flex-wrap gap-1.5">
          {selectors?.map((s) => (
            <SelectorChip key={s.id} id={s.id} kind={s.kind} value={s.value} />
          ))}
        </div>
      </Section>
      <Section title="Dış kaynaklara sor">
        <EnrichmentPanel targetId={`entity:${entityId}`} onSuggest={suggest} />
      </Section>
      <Section title="Dış araçlar">
        <ToolLinks kind="entity" value={name} />
      </Section>
      <Section title="Hazır arama sorguları">
        <DorkList kind="entity" value={name} />
      </Section>
    </div>
  );
}

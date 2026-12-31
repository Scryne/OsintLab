import { firstLine } from "@/lib/format";
import { statusLabel } from "@/lib/labels";
import type { Claim, InboxItem } from "@/lib/types";

/** Bildirimin satırı: önce neyin söz konusu olduğu (`konu`), sonra ona ne olduğu (`ne`). Sunucunun
 * başlığı çoğu bildirimde yalnız olayı söyler; hangi iddia olduğu `detail.claim_id`'dedir. */
export function bildirim(item: InboxItem, claims: Claim[] | null | undefined): { konu: string; ne: string } {
  const claim = claims?.find((c) => c.id === item.detail.claim_id);
  const yeni = item.title.match(/^Yeni iddia: ([\s\S]*)/);
  if (yeni) return { konu: claim ? firstLine(claim.text) : firstLine(yeni[1]), ne: "Yeni iddia" };
  if (!claim) return { konu: firstLine(item.title), ne: statusLabel("inboxItem", item.item_type) };
  const konu = firstLine(claim.text);
  if (/bağımsız olarak doğrulandı/.test(item.title)) return { konu, ne: "Bağımsız kaynak doğruladı" };
  if (/çeliş/.test(item.title)) return { konu, ne: "Başka bir iddiayla çelişiyor" };
  const kanit = item.title.match(/kanıt bağlandı \((.*)\)/);
  if (kanit) return { konu, ne: `Kanıt bağlandı: ${kanit[1]}` };
  return { konu, ne: firstLine(item.title) };
}

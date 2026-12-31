"use client";

import { useEffect, useSyncExternalStore } from "react";
import { api } from "@/lib/api";
import type { ClaimBasis, PartKey } from "@/lib/types";

/** Puanın dört katkısı, savaktaki sırasıyla. `max` katkının tavanıdır (`backend/app/confidence.py`). */
export const PARTS: { key: PartKey; label: string; unit: string; fill: string; color: string; max: number }[] = [
  { key: "source_quality", label: "Kaynak", unit: "kaynak", fill: "dolgu-kaynak", color: "var(--kaynak)", max: 0.4 },
  { key: "independence", label: "Bağımsızlık", unit: "bağımsız kaynak", fill: "dolgu-bagimsiz", color: "var(--bagimsiz)", max: 0.25 },
  { key: "evidence", label: "Kanıt", unit: "belge", fill: "dolgu-belge", color: "var(--belge)", max: 0.2 },
  { key: "corroboration", label: "Doğrulama", unit: "doğrulayan iddia", fill: "dolgu-dogrulayan", color: "var(--dogrulayan)", max: 0.15 },
];

/* Bütün iddiaların dökümü tek istekte gelir ve bileşenler arasında paylaşılır. Bir iddianın listedeki
 * puanı dökümdekinden farklıysa döküm eskimiştir, bir kez yeniden istenir. */
let store = new Map<string, ClaimBasis>();
let pending = false;
const asked = new Set<string>();
const listeners = new Set<() => void>();

function refresh() {
  if (pending) return;
  pending = true;
  api.claims
    .basis()
    .then((rows) => {
      store = new Map(rows.map((r) => [r.claim_id, r]));
      listeners.forEach((l) => l());
    })
    .catch(() => {})
    .finally(() => {
      pending = false;
    });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const snapshot = () => store;

/** Döküm haritası. Puanı bilinmeyen iddia `NaN` ile istenir: yalnız eksikse tazelenir. `need` listesindeki iddialardan biri eksik ya da puanı farklıysa tazelenir. */
export function useBasis(need: { id: string; confidence: number }[]): Map<string, ClaimBasis> {
  const map = useSyncExternalStore(subscribe, snapshot, snapshot);
  const stale = need.find((c) => {
    const have = map.get(c.id);
    return !have || Math.abs(have.confidence - c.confidence) > 0.0005;
  });
  const key = stale ? `${stale.id}:${stale.confidence}` : null;
  useEffect(() => {
    if (!key || asked.has(key)) return;
    asked.add(key);
    refresh();
  }, [key]);
  return map;
}

"use client";

import { createContext, useContext, useEffect, useState } from "react";

const SetRecord = createContext<(name: string | null) => void>(() => {});

/** Sekme başlığı: `Kayıt adı · Sayfa · OsintLab`. Next kök başlığı hidrasyondan sonra yeniden
 * yazdığı için `<head>` izlenir ve doğru başlık geri konur. */
export function DocumentTitleProvider({ page, children }: { page: string | null; children: React.ReactNode }) {
  const [record, setRecord] = useState<string | null>(null);
  useEffect(() => {
    // `document.title` boşlukları kırparak döner. Metin aynı biçimde sadeleşmezse karşılaştırma hiç
    // eşitlenmez ve gözlemci sekmeyi dondurur.
    const wanted = [record, page, "OsintLab"].filter(Boolean).join(" · ").replace(/\s+/g, " ").trim();
    const apply = () => {
      if (document.title !== wanted) document.title = wanted;
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => observer.disconnect();
  }, [record, page]);
  return <SetRecord.Provider value={setRecord}>{children}</SetRecord.Provider>;
}

export function useDocumentTitle(record?: string | null) {
  const set = useContext(SetRecord);
  useEffect(() => {
    set(record || null);
    return () => set(null);
  }, [record, set]);
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dugme } from "@/core/ui/button";
import { dosyaMuvekkilleriniAyarla, muvekkilSecenekleriGetir } from "../lib/actions";
import { MuvekkilSecici } from "./muvekkil-secici";

// Dosya Kapağı'nda müvekkile tek dokunuş: ana "Düzenle" sayfasına gitmeden değiştir / geri al.
export function MuvekkilYerinde({
  dosyaId,
  seciliIdler,
  children,
}: {
  dosyaId: string;
  seciliIdler: string[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [secenekler, setSecenekler] = useState<{ id: string; adSoyadUnvan: string }[] | null>(null);
  const [bekliyor, startTransition] = useTransition();
  const [hata, setHata] = useState<string | null>(null);
  const [onceki, setOnceki] = useState<string[] | null>(null);

  function ac() {
    setHata(null);
    startTransition(async () => {
      try {
        setSecenekler(await muvekkilSecenekleriGetir());
      } catch {
        setHata("Müvekkil listesi yüklenemedi.");
      }
    });
  }

  function gonder(idler: string[], geriAlma: boolean) {
    setHata(null);
    startTransition(async () => {
      const sonuc = await dosyaMuvekkilleriniAyarla(dosyaId, idler);
      if (sonuc.hata) return setHata(sonuc.hata);
      setOnceki(geriAlma ? null : (sonuc.onceki ?? null));
      setSecenekler(null);
      router.refresh();
    });
  }

  if (secenekler) {
    return (
      <form
        className="mt-1 w-full max-w-xl rounded-xl border border-[var(--link)]/60 bg-black/30 p-3 text-sm font-normal"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          gonder(new FormData(e.currentTarget).getAll("musteriIds").map(String), false);
        }}
      >
        <MuvekkilSecici musteriler={secenekler} seciliIdler={seciliIdler} />
        {hata && <p className="mb-2 text-[#ff7a70]">{hata}</p>}
        <div className="flex gap-2">
          <Dugme type="submit" boyut="kompakt" disabled={bekliyor}>
            Kaydet
          </Dugme>
          <Dugme type="button" varyant="ikincil" boyut="kompakt" disabled={bekliyor} onClick={() => { setHata(null); setSecenekler(null); }}>
            Vazgeç
          </Dugme>
        </div>
      </form>
    );
  }

  return (
    <>
      {children}
      <button type="button" disabled={bekliyor} onClick={ac} className="ml-2 text-sm font-medium text-[var(--link)] hover:underline">
        ✎ düzenle
      </button>
      {onceki && (
        <button type="button" disabled={bekliyor} onClick={() => gonder(onceki, true)} className="ml-3 text-sm font-medium text-[#ffd60a] hover:underline">
          ↶ Geri al
        </button>
      )}
      {hata && <span className="ml-2 text-sm font-normal text-[#ff7a70]">{hata}</span>}
    </>
  );
}

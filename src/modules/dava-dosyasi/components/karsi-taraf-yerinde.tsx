"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dugme } from "@/core/ui/button";
import { dosyaKarsiTaraflariniAyarla } from "../lib/actions";
import { KarsiTarafEkleyici } from "./karsi-taraf-ekleyici";

// Dosya Kapağı'nda karşı tarafa tek dokunuş: ana "Düzenle" sayfasına gitmeden ekle / kaldır / geri al.
export function KarsiTarafYerinde({
  dosyaId,
  karsiTaraflar,
  children,
}: {
  dosyaId: string;
  karsiTaraflar: { id: string; ad: string; tc?: string | null; detsis?: string | null }[];
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [bekliyor, startTransition] = useTransition();
  const [hata, setHata] = useState<string | null>(null);
  const [onceki, setOnceki] = useState<string[] | null>(null);

  function gonder(veri: FormData, geriAlma: boolean) {
    setHata(null);
    startTransition(async () => {
      const sonuc = await dosyaKarsiTaraflariniAyarla(dosyaId, veri);
      if (sonuc.hata) return setHata(sonuc.hata);
      setOnceki(geriAlma ? null : (sonuc.onceki ?? null));
      setAcik(false);
      router.refresh();
    });
  }

  if (acik) {
    return (
      <form
        className="mt-1 w-full max-w-xl rounded-xl border border-[var(--link)]/60 bg-black/30 p-3 text-sm font-normal"
        autoComplete="off"
        onSubmit={(e) => {
          e.preventDefault();
          const yazili = e.currentTarget.querySelector<HTMLInputElement>("#karsiTarafGirdi")?.value.trim();
          if (yazili) return setHata("Yazdığınız adı listeye almak için önce “Ekle”ye basın.");
          gonder(new FormData(e.currentTarget), false);
        }}
      >
        <KarsiTarafEkleyici baslangicKarsiTaraflar={karsiTaraflar} />
        {hata && <p className="mb-2 text-[#ff7a70]">{hata}</p>}
        <div className="flex gap-2">
          <Dugme type="submit" boyut="kompakt" disabled={bekliyor}>
            Kaydet
          </Dugme>
          <Dugme type="button" varyant="ikincil" boyut="kompakt" disabled={bekliyor} onClick={() => setAcik(false)}>
            Vazgeç
          </Dugme>
        </div>
      </form>
    );
  }

  return (
    <>
      {children}
      <button type="button" onClick={() => { setHata(null); setAcik(true); }} className="ml-2 text-sm font-medium text-[var(--link)] hover:underline">
        ✎ düzenle
      </button>
      {onceki && (
        <button
          type="button"
          disabled={bekliyor}
          onClick={() => {
            const veri = new FormData();
            onceki.forEach((id) => veri.append("karsiTarafIds", id));
            gonder(veri, true);
          }}
          className="ml-3 text-sm font-medium text-[#ffd60a] hover:underline"
        >
          ↶ Geri al
        </button>
      )}
      {hata && <span className="ml-2 text-sm font-normal text-[#ff7a70]">{hata}</span>}
    </>
  );
}

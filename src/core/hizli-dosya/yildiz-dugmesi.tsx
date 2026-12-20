"use client";

import { useOptimistic, useTransition } from "react";
import { hizliDosyaDegistir } from "./actions";

// Dosya kartindaki yildiz: dosyayi sol menudeki kisiye ozel "Hizli Dosya" listesine ekler/cikarir.
export function YildizDugmesi({ dosyaId, yildizli }: { dosyaId: string; yildizli: boolean }) {
  const [bekliyor, basla] = useTransition();
  const [gorunen, ayarla] = useOptimistic(yildizli);
  return (
    <button
      type="button"
      disabled={bekliyor}
      aria-pressed={gorunen}
      title={gorunen ? "Hızlı Dosya listemden çıkar" : "Hızlı Dosya listeme ekle"}
      onClick={() =>
        basla(async () => {
          ayarla(!gorunen);
          await hizliDosyaDegistir(dosyaId, !gorunen);
        })
      }
      className={`grid h-7 w-7 place-items-center rounded-md text-lg leading-none transition-colors hover:bg-white/10 ${gorunen ? "text-[#f5b942]" : "text-white/45 hover:text-white/80"}`}
    >
      <span aria-hidden="true">{gorunen ? "★" : "☆"}</span>
      <span className="sr-only">{gorunen ? "Hızlı Dosya listemden çıkar" : "Hızlı Dosya listeme ekle"}</span>
    </button>
  );
}

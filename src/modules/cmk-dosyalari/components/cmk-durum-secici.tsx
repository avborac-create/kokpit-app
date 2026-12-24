"use client";

import { useState, useTransition } from "react";
import { dosyaAsamaDegistir, dosyaDurumKoduDegistir } from "@/modules/dava-dosyasi/lib/durum-actions";
import type { CmkDurumSecenegi } from "@/modules/cmk-dosyalari/lib/sabitler";

// Listede iki ayri rozet: "Durum Kodu" (Açık/Kapalı) ve "Aşama" (Derdest, İstinafta...).
// Dokununca seçenekler açılır, seçilince hemen kaydedilir; üst çubuktaki "geri al" ile geri alınır.
// deger = seçenek kimliği (id). Aşama için boş değer "—" (aşama yok) demektir.
export function CMKDurumSecici({ id, alan, deger, secenekler }: { id: string; alan: "durumKodu" | "asama"; deger: string; secenekler: CmkDurumSecenegi[] }) {
  const [bekliyor, basla] = useTransition();
  const [hata, setHata] = useState("");
  const asama = alan === "asama";

  return (
    <span className="inline-flex shrink-0 flex-col items-start">
      <select
        aria-label={asama ? "Aşama" : "Durum kodu"}
        value={deger}
        disabled={bekliyor}
        onChange={(e) => {
          const yeni = e.target.value;
          setHata("");
          basla(async () => {
            try {
              setHata((await (asama ? dosyaAsamaDegistir(id, yeni) : dosyaDurumKoduDegistir(id, yeni))).hata ?? "");
            } catch {
              setHata("Kaydedilemedi, tekrar deneyin.");
            }
          });
        }}
        className={`max-w-full cursor-pointer appearance-none rounded-md [field-sizing:content] px-1.5 py-0.5 text-xs leading-4 disabled:opacity-50 [@media(pointer:coarse)]:min-h-8 [@media(pointer:coarse)]:px-3 ${asama ? "bg-[var(--accent-soft)] text-[#6db8ff]" : "bg-white/[0.08] text-white/80"}`}
      >
        {asama && <option value="" className="bg-neutral-800 text-neutral-100">—</option>}
        {secenekler.map((s) => (
          <option key={s.deger} value={s.deger} className="bg-neutral-800 text-neutral-100">
            {s.etiket}
          </option>
        ))}
      </select>
      {hata && <span className="mt-1 text-xs text-[#ff7a70]">{hata}</span>}
    </span>
  );
}

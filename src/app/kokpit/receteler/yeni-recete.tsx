"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { receteOlustur } from "./actions";

// "Reçete oluştur": şablondan ya da boş; dosyaId doluysa dosyaya bağlı, boşsa serbest.
export function YeniRecete({ sablonlar, dosyaId = "" }: { sablonlar: { id: string; ad: string }[]; dosyaId?: string }) {
  const yonlendirici = useRouter();
  const [sablon, setSablon] = useState(sablonlar[0]?.id ?? "");
  const [ad, setAd] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, basla] = useTransition();

  function olustur() {
    setHata("");
    basla(async () => {
      const s = await receteOlustur(ad, sablon, dosyaId);
      if (s.hata) setHata(s.hata);
      else {
        setAd("");
        yonlendirici.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <select value={sablon} onChange={(e) => setSablon(e.target.value)} aria-label="Şablon" className="alan-bmw [color-scheme:dark] sm:flex-1">
          {sablonlar.map((s) => (
            <option key={s.id} value={s.id}>{s.ad}</option>
          ))}
          <option value="">Boş reçete</option>
        </select>
        <input value={ad} onChange={(e) => setAd(e.target.value)} placeholder={sablon ? "Ad (boşsa şablon adı)" : "Reçete adı"} className="alan-bmw sm:flex-1" />
        <button type="button" disabled={bekliyor} onClick={olustur} className="min-h-11 rounded-lg border border-[#c9a24a] bg-[#4a3a1a] px-4 text-sm font-semibold text-[#f3dca0] disabled:opacity-50">
          Reçete oluştur
        </button>
      </div>
      {hata && <p className="text-sm text-red-300">{hata}</p>}
    </div>
  );
}

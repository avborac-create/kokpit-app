"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cizelgeOlustur } from "./actions";

// "Çizelge oluştur": ad, başlangıç haftası, hafta sayısı ve dönüşümlü sorumlular.
export function YeniCizelge({ varsayilanTarih }: { varsayilanTarih: string }) {
  const yonlendirici = useRouter();
  const [ad, setAd] = useState("");
  const [tarih, setTarih] = useState(varsayilanTarih);
  const [hafta, setHafta] = useState(8);
  const [kisiler, setKisiler] = useState("");
  const [gun, setGun] = useState(5);
  const [hata, setHata] = useState("");
  const [bekliyor, basla] = useTransition();

  function olustur() {
    setHata("");
    basla(async () => {
      const s = await cizelgeOlustur(ad, tarih, hafta, kisiler, gun);
      if (s.hata) setHata(s.hata);
      else {
        setAd("");
        setKisiler("");
        yonlendirici.refresh();
      }
    });
  }

  return (
    <details className="rounded-xl border border-white/10 bg-white/[0.04] p-3">
      <summary className="min-h-9 cursor-pointer text-sm font-semibold text-white">+ Yeni çizelge</summary>
      <div className="mt-3 flex max-w-md flex-col gap-3">
        <label className="flex flex-col gap-1 text-xs text-white/60">Çizelge adı
          <input value={ad} onChange={(e) => setAd(e.target.value)} placeholder="Kum temizlik çizelgesi" className="alan-bmw" />
        </label>
        <label className="flex flex-col gap-1 text-xs text-white/60">Başlangıç haftası (herhangi bir günü; pazartesiye çekilir)
          <input type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} className="alan-bmw [color-scheme:dark]" />
        </label>
        <label className="flex flex-col gap-1 text-xs text-white/60">Hafta sayısı
          <input type="number" min={1} max={52} value={hafta} onChange={(e) => setHafta(Number(e.target.value))} className="alan-bmw" />
        </label>
        <label className="flex flex-col gap-1 text-xs text-white/60">Günler
          <select value={gun} onChange={(e) => setGun(Number(e.target.value))} className="alan-bmw [color-scheme:dark]">
            <option value={5}>Pazartesi – Cuma</option>
            <option value={7}>Pazartesi – Pazar</option>
          </select>
        </label>
        <label className="flex flex-col gap-1 text-xs text-white/60">Sorumlular (her satıra bir ad; haftalar sırayla dönüşümlü dağıtılır)
          <textarea value={kisiler} onChange={(e) => setKisiler(e.target.value)} rows={3} placeholder={"Bora\nOğuzhan"} className="alan-bmw" />
        </label>
        <button type="button" disabled={bekliyor} onClick={olustur} className="min-h-11 rounded-lg border border-[#c9a24a] bg-[#4a3a1a] px-4 text-sm font-semibold text-[#f3dca0] disabled:opacity-50">Çizelge oluştur</button>
        {hata && <p className="text-sm text-red-300">{hata}</p>}
      </div>
    </details>
  );
}

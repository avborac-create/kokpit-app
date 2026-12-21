"use client";

import { useState, useTransition } from "react";
import { MENU_BLOKLARI } from "@/core/menu/siralama";
import { menuSirasiKaydet } from "./actions";

const AD = new Map(MENU_BLOKLARI.map((b) => [b.anahtar, b.ad]));

export function MenuSirasiDuzenleyici({ baslangic, kayitliMi }: { baslangic: string[]; kayitliMi: boolean }) {
  const [sira, siraAyarla] = useState(baslangic);
  const [ozel, ozelAyarla] = useState(kayitliMi);
  const [bekliyor, basla] = useTransition();
  const [mesaj, mesajAyarla] = useState("");

  function kaydet(yeni: string[] | null, onceki: string[], oncekiOzel: boolean) {
    mesajAyarla("");
    basla(async () => {
      try {
        await menuSirasiKaydet(yeni);
        mesajAyarla(yeni ? "Sıra kaydedildi." : "Varsayılan sıraya dönüldü.");
      } catch {
        siraAyarla(onceki);
        ozelAyarla(oncekiOzel);
        mesajAyarla("Kaydedilemedi, lütfen tekrar deneyin.");
      }
    });
  }

  function tasi(i: number, yon: -1 | 1) {
    const j = i + yon;
    if (j < 0 || j >= sira.length) return;
    const yeni = [...sira];
    [yeni[i], yeni[j]] = [yeni[j], yeni[i]];
    const onceki = sira;
    const oncekiOzel = ozel;
    siraAyarla(yeni);
    ozelAyarla(true);
    kaydet(yeni, onceki, oncekiOzel);
  }

  function varsayilan() {
    const onceki = sira;
    const oncekiOzel = ozel;
    siraAyarla(MENU_BLOKLARI.map((b) => b.anahtar));
    ozelAyarla(false);
    kaydet(null, onceki, oncekiOzel);
  }

  return (
    <div className="max-w-md">
      <ul className="flex flex-col gap-1.5">
        <li className="rounded-lg bg-white/[0.04] px-3 py-2 text-sm text-white/45">Ana Sayfa (sabit)</li>
        {sira.map((k, i) => (
          <li key={k} className="flex items-center gap-2 rounded-lg bg-white/[0.08] px-3 py-2 text-sm text-white">
            <span className="flex-1">{AD.get(k)}</span>
            <button type="button" disabled={bekliyor || i === 0} onClick={() => tasi(i, -1)} aria-label={`${AD.get(k)} öğesini yukarı taşı`} className="rounded px-2 py-1 hover:bg-white/10 disabled:opacity-30">↑</button>
            <button type="button" disabled={bekliyor || i === sira.length - 1} onClick={() => tasi(i, 1)} aria-label={`${AD.get(k)} öğesini aşağı taşı`} className="rounded px-2 py-1 hover:bg-white/10 disabled:opacity-30">↓</button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-center gap-3">
        <button type="button" disabled={bekliyor || !ozel} onClick={varsayilan} className="rounded-lg bg-white/10 px-3 py-1.5 text-sm text-white hover:bg-white/15 disabled:opacity-40">
          Varsayılan sıraya dön
        </button>
        <span role="status" className="text-sm text-white/60">{mesaj}</span>
      </div>
    </div>
  );
}

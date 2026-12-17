"use client";

import { useState, useTransition } from "react";
import type { CMKDosyaDurumu } from "@prisma/client";
import { cmkDurumDegistir } from "@/modules/cmk-dosyalari/lib/actions";
import { CMK_DOSYA_DURUMLARI } from "@/modules/cmk-dosyalari/lib/sabitler";

// Listede durum rozeti: dokununca secenekler acilir, secilince hemen kaydedilir.
export function CMKDurumSecici({ id, durum }: { id: string; durum: CMKDosyaDurumu }) {
  const [bekliyor, basla] = useTransition();
  const [hata, setHata] = useState("");

  return (
    <span className="inline-flex shrink-0 flex-col items-end">
      <select
        aria-label="Dosya durumu"
        value={durum}
        disabled={bekliyor}
        onChange={(e) => {
          const yeni = e.target.value as CMKDosyaDurumu;
          setHata("");
          basla(async () => {
            try {
              setHata((await cmkDurumDegistir(id, yeni)).hata ?? "");
            } catch {
              setHata("Kaydedilemedi, tekrar deneyin.");
            }
          });
        }}
        className="min-h-8 cursor-pointer rounded-full [field-sizing:content] bg-[var(--accent-soft)] px-3 py-1 text-xs text-[#6db8ff] disabled:opacity-50"
      >
        {CMK_DOSYA_DURUMLARI.map((s) => (
          <option key={s.deger} value={s.deger} className="bg-neutral-800 text-neutral-100">
            {s.etiket}
          </option>
        ))}
      </select>
      {hata && <span className="mt-1 text-xs text-[#ff7a70]">{hata}</span>}
    </span>
  );
}

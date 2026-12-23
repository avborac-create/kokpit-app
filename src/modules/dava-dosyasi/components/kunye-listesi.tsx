"use client";

import { useState, type ReactNode } from "react";
import { siraKaydet, sirayaDiz, tercihYaz, useTercih } from "@/core/ui/gorunum-tercihi";
import { KUNYE_SIRA_ANAHTARI } from "@/core/ui/kunye-sira-anahtari";
import { SurukleSirala } from "@/core/ui/surukle-sirala";

// Dosya kartındaki künye bilgileri; sırasını kullanıcı "Sırala" ile belirler.
export function KunyeListesi({ bilgiler }: { bilgiler: { anahtar: string; ad: string; deger: ReactNode }[] }) {
  const [siraliyor, setSiraliyor] = useState(false);
  const sirali = sirayaDiz(bilgiler, useTercih(KUNYE_SIRA_ANAHTARI)).map((b) => ({
    anahtar: b.anahtar,
    ad: b.ad,
    icerik: (
      <>
        <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-white/45">{b.ad}</p>
        <p className="break-words text-[0.95rem] font-medium leading-snug text-white">{b.deger || "—"}</p>
      </>
    ),
  }));

  return (
    <div className="text-sm">
      <div className="flex justify-end gap-2">
        {siraliyor && (
          <button type="button" onClick={() => tercihYaz(KUNYE_SIRA_ANAHTARI, "")} className="rounded-full px-3 py-1.5 text-xs text-white/60 hover:bg-white/10">
            Varsayılan sıra
          </button>
        )}
        <button type="button" onClick={() => setSiraliyor(!siraliyor)} className="rounded-full bg-white/[0.06] px-3 py-1.5 text-xs text-white/80 hover:bg-white/10">
          {siraliyor ? "Bitti" : "Sırala"}
        </button>
      </div>
      {siraliyor ? (
        <SurukleSirala ogeler={sirali} onSirala={(a) => siraKaydet(KUNYE_SIRA_ANAHTARI, a)} className="divide-y divide-white/10" satirSinifi="py-2" />
      ) : (
        <ul className="divide-y divide-white/10">
          {sirali.map((o) => (
            <li key={o.anahtar} className="py-3">{o.icerik}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

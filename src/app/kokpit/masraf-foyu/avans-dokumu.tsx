"use client";

import { useState } from "react";
import Link from "next/link";
import { TL } from "./hesap";
import { mecraAdi } from "./sabitler";

export type AvansSatiri = { id: string; tur: string; tarih: string; tutar: number; mecra: string | null; aciklama: string | null };

// Alinan avans toplami; dokununca tarih, mecra ve tutar dokumu acilir.
export function AvansDokumu({ toplamTutar, avanslar, baslik = "Alınan avans", onceki }: { toplamTutar: number; avanslar: AvansSatiri[]; baslik?: string; onceki?: number }) {
  const [acik, setAcik] = useState(false);
  const ad = (a: AvansSatiri) => (a.tur === "ACILIS" ? "Açılış / düzeltme" : mecraAdi(a.mecra));
  const mecralar = new Map<string, number>();
  for (const a of avanslar) mecralar.set(ad(a), (mecralar.get(ad(a)) ?? 0) + a.tutar);
  return (
    <div>
      <button onClick={() => setAcik(!acik)} aria-expanded={acik} className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left">
        <span className="text-white/60">{baslik} <span className="ml-1 whitespace-nowrap text-xs text-sky-300">{acik ? "▾ kapat" : `▸ ayrıntı (${avanslar.length})`}</span></span>
        <b className="whitespace-nowrap text-white">{TL(toplamTutar)}</b>
      </button>
      {acik && (
        <div className="border-t border-white/10 bg-white/5 px-3 py-2 text-xs">
          {mecralar.size > 1 && <p className="mb-1 border-b border-white/10 pb-1 text-white/60">{[...mecralar].map(([m, t]) => `${m}: ${TL(t)}`).join(" · ")}</p>}
          {avanslar.map((a) => (
            <p key={a.id} className="flex items-baseline justify-between gap-2 py-1">
              <span>
                {new Date(a.tarih).toLocaleDateString("tr-TR")} · <b>{ad(a)}</b>
                {a.aciklama ? <span className="text-white/50"> · {a.aciklama}</span> : null}
              </span>
              <span className="whitespace-nowrap">{TL(a.tutar)}</span>
            </p>
          ))}
          {onceki != null && <p className="mt-1 flex justify-between gap-2 border-t border-white/10 pt-1 text-white/60"><span>Önceki föylerin harcaması</span><span className="whitespace-nowrap">{TL(onceki)}</span></p>}
          {avanslar.length === 0 && <p className="text-white/45">Avans kaydı yok.</p>}
          <Link href="/kokpit/masraf-foyu/avanslar" className="mt-1 inline-block underline">Avans ekle / düzelt (Avans Defteri) →</Link>
        </div>
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { TL } from "./hesap";
import { useTercih } from "./tercih";
import type { AvansSatiri } from "./veri";

const BICIMLER = ["satir-ici", "yan-panel"] as const;
const tarihTR = (t: string) => new Date(t).toLocaleDateString("tr-TR");

function Dokum({ satirlar }: { satirlar: AvansSatiri[] }) {
  const mecraToplami = new Map<string, number>();
  for (const a of satirlar) mecraToplami.set(a.mecra || "Mecra yazılmamış", (mecraToplami.get(a.mecra || "Mecra yazılmamış") ?? 0) + a.tutar);
  return (
    <div className="text-sm">
      {mecraToplami.size > 0 && (
        <p className="mb-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-white/60">
          {[...mecraToplami].map(([m, t]) => (
            <span key={m}>{m}: <b className="text-white/85">{TL(t)}</b></span>
          ))}
        </p>
      )}
      <table className="w-full">
        <thead className="text-left text-[11px] text-white/45">
          <tr><th className="py-1 pr-2">Tarih</th><th className="py-1 pr-2">Mecra</th><th className="py-1 pr-2">Açıklama</th><th className="py-1 text-right">Tutar</th></tr>
        </thead>
        <tbody>
          {satirlar.map((a) => (
            <tr key={a.id} className="border-t border-white/10 align-top">
              <td className="py-1.5 pr-2 whitespace-nowrap">{tarihTR(a.tarih)}</td>
              <td className="py-1.5 pr-2 whitespace-nowrap text-white/75">{a.mecra ?? <span className="text-white/35">—</span>}</td>
              <td className="py-1.5 pr-2 text-white/60">{a.tur === "ACILIS" ? "Açılış / devir" : a.aciklama}</td>
              <td className="py-1.5 text-right whitespace-nowrap">{TL(a.tutar)}</td>
            </tr>
          ))}
          {satirlar.length === 0 && <tr><td colSpan={4} className="py-3 text-center text-white/45">Henüz avans girişi yok.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

// Ozet karti: yalniz toplam avans gorunur; basinca avans dokumu (tarih, mecra, tutar) acilir.
// Aciliş bicimi kullanici secimli: kartin icinde genisler ya da sagdan yan panel acilir.
export function AvansOzeti({ etiket, toplam, satirlar, not }: { etiket: string; toplam: number; satirlar: AvansSatiri[]; not?: string }) {
  const [acik, setAcik] = useState(false);
  const [bicim, setBicim] = useTercih<(typeof BICIMLER)[number]>("kokpit_foy_avans_bicimi", "satir-ici", BICIMLER);
  const secici = (
    <button onClick={() => setBicim(bicim === "satir-ici" ? "yan-panel" : "satir-ici")} className="text-[11px] text-white/45 underline-offset-2 hover:text-white/80 hover:underline">
      {bicim === "satir-ici" ? "Yan panelde aç" : "Kartın içinde aç"}
    </button>
  );
  return (
    <div className="glass rounded-xl p-3">
      <button onClick={() => setAcik(!acik)} aria-expanded={acik} className="flex w-full items-start justify-between gap-2 text-left">
        <span>
          <span className="block text-xs text-white/50">{etiket}</span>
          <span className="block text-lg font-semibold text-white">{TL(toplam)}</span>
        </span>
        <span className="mt-1 text-xs text-white/50">{acik ? "▲ gizle" : `▼ ${satirlar.length} giriş`}</span>
      </button>
      {acik && bicim === "satir-ici" && (
        <div className="mt-2 border-t border-white/10 pt-2">
          <Dokum satirlar={satirlar} />
          {not && <p className="mt-2 text-[11px] text-amber-300">{not}</p>}
          <div className="mt-2">{secici}</div>
        </div>
      )}
      {acik && bicim === "yan-panel" && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={() => setAcik(false)}>
          <aside onClick={(e) => e.stopPropagation()} className="glass h-full w-full max-w-md overflow-y-auto border-l border-white/15 bg-slate-950/90 p-4">
            <div className="mb-3 flex items-start justify-between">
              <div>
                <p className="text-xs text-white/50">{etiket}</p>
                <p className="text-xl font-semibold text-white">{TL(toplam)}</p>
              </div>
              <button onClick={() => setAcik(false)} className="rounded-lg border border-white/15 px-2 py-1 text-sm text-white/70 hover:bg-white/10">Kapat ✕</button>
            </div>
            <Dokum satirlar={satirlar} />
            {not && <p className="mt-2 text-[11px] text-amber-300">{not}</p>}
            <div className="mt-3">{secici}</div>
          </aside>
        </div>
      )}
    </div>
  );
}

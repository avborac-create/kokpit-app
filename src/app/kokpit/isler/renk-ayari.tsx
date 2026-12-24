"use client";

import { KOSULLAR, RENKLER, type RenkKurali } from "./duzen";

const secim = "cursor-pointer rounded-md border border-white/10 bg-transparent px-2 py-1.5 text-sm text-white outline-none [color-scheme:dark]";
const kucuk = "rounded-md px-2 py-1.5 text-sm text-white/70 hover:bg-white/10 disabled:opacity-25";

export function RenkAyari({ kurallar, yaz }: { kurallar: RenkKurali[]; yaz: (k: RenkKurali[]) => void }) {
  const degistir = (n: number, yeni: RenkKurali) => yaz(kurallar.map((k, i) => (i === n ? yeni : k)));
  return (
    <div className="w-full space-y-1.5">
      {kurallar.map((k, n) => (
        <div key={n} className="flex flex-wrap items-center gap-1">
          <span aria-hidden className="h-4 w-4 rounded" style={{ background: RENKLER.find((r) => r.k === k.renk)?.kod }} />
          <select aria-label={`${n + 1}. renk koşulu`} value={k.kosul} onChange={(e) => degistir(n, { ...k, kosul: e.target.value })} className={secim}>
            {KOSULLAR.map((x) => <option key={x.k} value={x.k}>{x.ad}</option>)}
          </select>
          <select aria-label={`${n + 1}. kural rengi`} value={k.renk} onChange={(e) => degistir(n, { ...k, renk: e.target.value as RenkKurali["renk"] })} className={secim}>
            {RENKLER.map((r) => <option key={r.k} value={r.k}>{r.ad}</option>)}
          </select>
          <button type="button" aria-label="Renk kuralını yukarı al" disabled={n === 0} onClick={() => yaz(kurallar.map((x, i) => (i === n - 1 ? kurallar[n] : i === n ? kurallar[n - 1] : x)))} className={`${kucuk} ml-auto`}>↑</button>
          <button type="button" aria-label="Renk kuralını kaldır" onClick={() => yaz(kurallar.filter((_, i) => i !== n))} className={kucuk}>✕</button>
        </div>
      ))}
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => yaz([...kurallar, { kosul: "gecikmis", renk: "kirmizi" }])} className={kucuk}>+ Renk kuralı ekle</button>
        {kurallar.length > 0 && <button type="button" onClick={() => yaz([])} className="ml-auto text-xs text-white/55 underline">Varsayılana dön</button>}
      </div>
    </div>
  );
}

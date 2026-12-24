"use client";

import { SIRA_ALANLARI, VARSAYILAN_KURALLAR, type SiraKurali } from "./siralama";

export type SiraModu = "kendi" | "oto" | "kural";

const hap = (aktif: boolean) => `rounded-full border px-3 py-1.5 text-sm ${aktif ? "border-[var(--accent)] bg-[var(--accent)]/20 font-semibold text-white" : "border-white/15 text-white/70 hover:bg-white/10"}`;
const kucuk = "rounded-md px-2 py-1.5 text-sm text-white/70 hover:bg-white/10 disabled:opacity-25";
const secim = "cursor-pointer rounded-md border border-white/10 bg-transparent px-2 py-1.5 text-sm text-white outline-none [color-scheme:dark]";

export function SiralamaAyari({ modu, modSec, kurallar, kurallariYaz, siraSifirla }: { modu: SiraModu; modSec: (m: SiraModu) => void; kurallar: SiraKurali[]; kurallariYaz: (k: SiraKurali[]) => void; siraSifirla: () => void }) {
  const kalan = SIRA_ALANLARI.filter((a) => !kurallar.some((k) => k.alan === a.k));
  const degistir = (n: number, yeni: SiraKurali) => kurallariYaz(kurallar.map((k, i) => (i === n ? yeni : k)));
  const tasi = (n: number) => kurallariYaz(kurallar.map((k, i) => (i === n - 1 ? kurallar[n] : i === n ? kurallar[n - 1] : k)));
  return (
    <div className="w-full space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {([["kendi", "Kendi sıram (sürükle)"], ["oto", "Son gün ve öncelik"], ["kural", "Sıralama kuralları"]] as const).map(([k, ad]) => (
          <button key={k} type="button" aria-pressed={modu === k} onClick={() => modSec(k)} className={hap(modu === k)}>{ad}</button>
        ))}
        {modu === "kendi" && <button type="button" onClick={siraSifirla} className="px-2 text-sm text-white/60 underline">Sıramı sıfırla</button>}
      </div>
      {modu === "kural" && (
        <div className="space-y-1.5 rounded-xl border border-white/10 p-2">
          {kurallar.map((k, n) => {
            const alan = SIRA_ALANLARI.find((a) => a.k === k.alan)!;
            return (
              <div key={k.alan} className="flex flex-wrap items-center gap-1">
                <span className="w-5 text-xs text-white/45">{n + 1}.</span>
                <select aria-label={`${n + 1}. kural alanı`} value={k.alan} onChange={(e) => degistir(n, { alan: e.target.value as SiraKurali["alan"], ters: false })} className={secim}>
                  {[alan, ...kalan].map((a) => <option key={a.k} value={a.k}>{a.ad}</option>)}
                </select>
                <select aria-label={`${n + 1}. kural yönü`} value={k.ters ? "ters" : "duz"} onChange={(e) => degistir(n, { alan: k.alan, ters: e.target.value === "ters" })} className={secim}>
                  <option value="duz">{alan.duz}</option>
                  <option value="ters">{alan.ters}</option>
                </select>
                <button type="button" aria-label="Kuralı yukarı al" disabled={n === 0} onClick={() => tasi(n)} className={`${kucuk} ml-auto`}>↑</button>
                <button type="button" aria-label="Kuralı kaldır" onClick={() => kurallariYaz(kurallar.filter((_, i) => i !== n))} className={kucuk}>✕</button>
              </div>
            );
          })}
          {kurallar.length === 0 && <p className="text-sm text-white/45">Kural yok; son gün ve öncelik sırası kullanılır.</p>}
          <div className="flex flex-wrap items-center gap-2">
            {kalan.length > 0 && <button type="button" onClick={() => kurallariYaz([...kurallar, { alan: kalan[0].k, ters: false }])} className={kucuk}>+ Sıralama ekle</button>}
            <button type="button" onClick={() => kurallariYaz(VARSAYILAN_KURALLAR)} className="ml-auto text-xs text-white/55 underline">Varsayılana dön</button>
          </div>
        </div>
      )}
    </div>
  );
}

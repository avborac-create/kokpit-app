"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cizelgeAdiDegistir, cizelgeArsivle, haftaEkle, haftaGizle, hucreIsaretle, sonrasiniTersCevir, sorumluDegistir } from "./actions";
import { GUN_ADLARI, bugun, gunEtiketi, tarihEkle, type CizelgeVerisi } from "./ortak";

export function CizelgeTablosu({ cizelge }: { cizelge: CizelgeVerisi }) {
  const yonlendirici = useRouter();
  const [hata, setHata] = useState("");
  const [gizlileriGoster, setGizlileriGoster] = useState(false);
  const [duzenlenen, setDuzenlenen] = useState<string | null>(null);
  const [metin, setMetin] = useState("");
  const [adDuzenle, setAdDuzenle] = useState(false);
  const [ad, setAd] = useState(cizelge.ad);
  const [bekliyor, basla] = useTransition();
  const bugunTarih = bugun();

  function calistir(is: () => Promise<{ hata?: string }>) {
    setHata("");
    basla(async () => {
      const s = await is();
      if (s.hata) setHata(s.hata);
      else yonlendirici.refresh();
    });
  }

  const hucre = (satirId: string, gun: number) => cizelge.hucreler.find((h) => h.satirId === satirId && h.gun === gun);
  const gizliSayisi = cizelge.satirlar.filter((s) => s.gizli).length;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {adDuzenle ? (
          <div className="flex gap-2">
            <input value={ad} onChange={(e) => setAd(e.target.value)} className="alan-bmw" aria-label="Çizelge adı" />
            <button type="button" className="rounded-lg bg-[var(--accent-soft)] px-3 text-sm text-[#8fb4e8]" onClick={() => { calistir(() => cizelgeAdiDegistir(cizelge.id, ad)); setAdDuzenle(false); }}>Kaydet</button>
            <button type="button" className="px-2 text-sm text-white/55" onClick={() => { setAd(cizelge.ad); setAdDuzenle(false); }}>Vazgeç</button>
          </div>
        ) : (
          <button type="button" className="min-h-9 rounded px-1 text-xs text-white/50 hover:text-white" onClick={() => setAdDuzenle(true)}>Adı değiştir</button>
        )}
        <div className="flex flex-wrap gap-1 text-sm">
          <a href={`/cizelge-yazdir/${cizelge.id}`} target="_blank" rel="noreferrer" className="min-h-9 rounded-lg bg-white/10 px-3 py-2 text-white hover:bg-white/15">🖨 Yazdır (yatay)</a>
          <button type="button" disabled={bekliyor} className="min-h-9 rounded-lg px-3 text-white/60 hover:text-white" onClick={() => calistir(() => cizelgeArsivle(cizelge.id, !cizelge.arsivde))}>{cizelge.arsivde ? "Arşivden çıkar" : "Arşive al"}</button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full min-w-[34rem] border-collapse text-sm">
          <thead>
            <tr className="bg-white/[0.06] text-left text-xs uppercase tracking-wide text-white/60">
              <th className="px-3 py-2">Sorumlu</th>
              {GUN_ADLARI.slice(0, cizelge.gunSayisi).map((g) => <th key={g} className="px-2 py-2 text-center">{g}</th>)}
              <th className="w-20" />
            </tr>
          </thead>
          <tbody>
            {cizelge.satirlar.map((s, i) => {
              if (s.gizli && !gizlileriGoster) return null;
              return (
                <tr key={s.id} className={`border-t border-white/[0.07] ${s.gizli ? "opacity-50" : ""}`}>
                  <td className="px-3 py-1.5">
                    {duzenlenen === s.id ? (
                      <span className="flex gap-1">
                        <input value={metin} onChange={(e) => setMetin(e.target.value)} className="alan-bmw !min-h-9 !py-1" aria-label="Sorumlu adı" autoFocus />
                        <button type="button" className="rounded bg-[var(--accent-soft)] px-2 text-xs text-[#8fb4e8]" onClick={() => { calistir(() => sorumluDegistir(cizelge.id, s.id, metin)); setDuzenlenen(null); }}>Tamam</button>
                      </span>
                    ) : (
                      <button type="button" title="Sorumluyu değiştir" className="min-h-9 text-left font-semibold text-white hover:underline" onClick={() => { setDuzenlenen(s.id); setMetin(s.sorumlu); }}>{s.sorumlu}</button>
                    )}
                  </td>
                  {Array.from({ length: cizelge.gunSayisi }, (_, g) => {
                    const h = hucre(s.id, g);
                    const bugunMu = tarihEkle(cizelge.baslangic, i * 7 + g).toISOString().slice(0, 10) === bugunTarih;
                    return (
                      <td key={g} className="p-1 text-center">
                        <button
                          type="button"
                          disabled={bekliyor || !!s.gizli}
                          title={h?.iz || "İşaretle"}
                          aria-pressed={!!h}
                          aria-label={`${s.sorumlu} ${gunEtiketi(cizelge.baslangic, i, g)}`}
                          onClick={() => calistir(() => hucreIsaretle(cizelge.id, s.id, g))}
                          className={`flex min-h-11 w-full min-w-[4.5rem] flex-col items-center justify-center rounded-lg border px-1 py-1 text-xs ${h ? "border-[#2f7be0] bg-[#2f7be0]/25 text-white" : bugunMu ? "border-[#e0a93d] text-white" : "border-white/10 text-white/70 hover:bg-white/[0.06]"}`}
                        >
                          <span>{gunEtiketi(cizelge.baslangic, i, g)}</span>
                          {h && <span className="text-[11px] font-semibold text-[#8fd0ff]">✓ {h.deger}</span>}
                        </button>
                      </td>
                    );
                  })}
                  <td className="whitespace-nowrap px-1">
                    <button type="button" disabled={bekliyor || !!s.gizli} title="Bu haftadan sonrasında sorumluların sırasını ters çevir (tekrar basınca eski düzene döner)" className="min-h-9 rounded px-2 text-xs text-white/45 hover:text-white" onClick={() => calistir(() => sonrasiniTersCevir(cizelge.id, s.id))}>⇄</button>
                    <button type="button" disabled={bekliyor} title={s.gizli ? "Haftayı geri getir" : "Haftayı gizle"} className="min-h-9 rounded px-2 text-xs text-white/45 hover:text-white" onClick={() => calistir(() => haftaGizle(cizelge.id, s.id, !s.gizli))}>{s.gizli ? "↺" : "✕"}</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button type="button" disabled={bekliyor} className="rounded-lg bg-[var(--accent-soft)] px-4 py-2 text-[#8fb4e8] disabled:opacity-40" onClick={() => calistir(() => haftaEkle(cizelge.id, 1))}>+ Hafta ekle</button>
        <button type="button" disabled={bekliyor} className="rounded-lg px-3 py-2 text-white/60 hover:text-white" onClick={() => calistir(() => haftaEkle(cizelge.id, 4))}>+ 4 hafta</button>
        {gizliSayisi > 0 && (
          <button type="button" className="px-3 py-2 text-white/55 hover:text-white" onClick={() => setGizlileriGoster((x) => !x)}>{gizlileriGoster ? "Gizlileri sakla" : `Gizlileri göster (${gizliSayisi})`}</button>
        )}
        <span className="text-xs text-white/40">Kutuya tıklayınca işaretlenir, tekrar tıklayınca geri alınır. Sorumlu adına tıklayarak o haftayı değiştirebilir, ⇄ ile o haftadan sonrasının sırasını ters çevirebilirsiniz.</span>
      </div>
      {hata && <p className="text-sm text-red-300">{hata}</p>}
    </div>
  );
}

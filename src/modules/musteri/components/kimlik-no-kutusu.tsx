"use client";

import { useState, useTransition } from "react";
import { Dugme } from "@/core/ui/button";
import { kimlikNoAdi } from "@/core/metin/kimlik-no";
import { musteriKimlikGoreviAc, musteriKimlikNoKaydet } from "@/modules/musteri/lib/kimlik-actions";

// Muvekkil sayfasinin basindaki tek satir: numara varsa kopyala/duzelt, yoksa gir ya da goreve birak.
export function KimlikNoKutusu({ musteriId, kimlikNo, iz, tuzel, gorevAcik }: { musteriId: string; kimlikNo: string | null; iz: string | null; tuzel: boolean; gorevAcik: boolean }) {
  const [duzenle, setDuzenle] = useState(false);
  const [deger, setDeger] = useState(kimlikNo ?? "");
  const [hata, setHata] = useState("");
  const [kopyalandi, setKopyalandi] = useState(false);
  const [bekliyor, baslat] = useTransition();
  const ad = kimlikNoAdi(tuzel);

  function kaydet(e: React.FormEvent) {
    e.preventDefault();
    baslat(async () => {
      const s = await musteriKimlikNoKaydet(musteriId, deger);
      setHata(s.hata ?? "");
      if (!s.hata) setDuzenle(false);
    });
  }
  async function kopyala() {
    await navigator.clipboard.writeText(kimlikNo ?? "");
    setKopyalandi(true);
    setTimeout(() => setKopyalandi(false), 1500);
  }

  const eksik = !kimlikNo;
  return (
    <div className={`rounded-2xl px-4 py-2.5 ${eksik ? "border border-[#f2b04c]/40 bg-[#f2b04c]/10" : "glass"}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-[#8fb4e8]">{ad}</span>
        {kimlikNo && !duzenle ? (
          <>
            <span className="font-mono text-[15px] font-semibold text-white">{kimlikNo}</span>
            <button type="button" onClick={kopyala} className="text-xs font-semibold text-[#6db8ff] hover:underline">{kopyalandi ? "Kopyalandı ✓" : "Kopyala"}</button>
            <button type="button" onClick={() => { setDeger(kimlikNo); setDuzenle(true); }} className="ml-auto text-xs text-white/60 hover:text-white">Düzelt</button>
          </>
        ) : (
          <form onSubmit={kaydet} className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
            <input
              value={deger}
              onChange={(e) => { setDeger(e.target.value); setHata(""); }}
              inputMode="numeric"
              maxLength={11}
              aria-label={ad}
              placeholder={tuzel ? "10 haneli" : "11 haneli"}
              className="w-40 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 font-mono text-sm text-white outline-none focus:border-[var(--accent)]"
            />
            <Dugme type="submit" boyut="kompakt" disabled={bekliyor || (eksik && !deger.trim())}>Kaydet</Dugme>
            {duzenle && <button type="button" onClick={() => { setDuzenle(false); setHata(""); }} className="text-xs text-white/60 hover:text-white">Vazgeç</button>}
            {eksik &&
              (gorevAcik ? (
                <span className="text-xs text-white/60">Görevi açık</span>
              ) : (
                <button type="button" disabled={bekliyor} onClick={() => baslat(async () => { const s = await musteriKimlikGoreviAc(musteriId); setHata(s.hata ?? ""); })} className="text-xs font-semibold text-[#6db8ff] hover:underline">
                  Sonra gireceğim (görev aç)
                </button>
              ))}
          </form>
        )}
      </div>
      {hata && <p className="mt-1 text-xs text-[#ff7a70]">{hata}</p>}
      {kimlikNo && iz && <p className="mt-0.5 text-[11px] text-white/45">Giren: {iz}</p>}
    </div>
  );
}

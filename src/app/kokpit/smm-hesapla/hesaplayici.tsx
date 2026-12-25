"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { smmArsivle, smmDosyaAra, smmDosyaBagla, smmKaydet } from "./actions";
import { VARSAYILAN_KALEMLER, VARSAYILAN_ORANLAR, kurusaCevir, smmHesapla, tl, type SmmOranlar } from "./hesap";
import type { KayitliSmm } from "./veri";

type Satir = { ad: string; tutar: string };
const kurusMetni = (k: number) => (k / 100).toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

// SMM Hesapla: alacak kalemleri girilir, makbuza esas tutar, KDV, stopaj, tevkifat ve net ücret anında görünür.
// Kalem adları, kalem sayısı ve oranlar yerinde değiştirilebilir (yönetici standardı: KDV %20, tevkifat %50, stopaj %20).
export function Hesaplayici({ kayit, sabitDosya }: { kayit?: KayitliSmm; sabitDosya?: { id: string; ad: string } }) {
  const yonlendirici = useRouter();
  const [ad, setAd] = useState(kayit?.ad ?? "");
  const [oranlar, setOranlar] = useState<Record<keyof SmmOranlar, string>>({
    kdv: String(kayit?.oranlar.kdv ?? VARSAYILAN_ORANLAR.kdv),
    tevkifat: String(kayit?.oranlar.tevkifat ?? VARSAYILAN_ORANLAR.tevkifat),
    stopaj: String(kayit?.oranlar.stopaj ?? VARSAYILAN_ORANLAR.stopaj),
  });
  const [satirlar, setSatirlar] = useState<Satir[]>(
    kayit ? kayit.kalemler.map((k) => ({ ad: k.ad, tutar: kurusMetni(k.kurus) })) : VARSAYILAN_KALEMLER.map((a) => ({ ad: a, tutar: "" })),
  );
  const [not, setNot] = useState(kayit?.not ?? "");
  const [dosya, setDosya] = useState<{ id: string; ad: string }>(sabitDosya ?? { id: kayit?.dosyaId ?? "", ad: kayit?.dosyaAd ?? "" });
  const [arama, setArama] = useState("");
  const [bulunan, setBulunan] = useState<{ id: string; ad: string }[]>([]);
  const [mesaj, setMesaj] = useState("");
  const [bekliyor, basla] = useTransition();

  const o: SmmOranlar = { kdv: Number(oranlar.kdv.replace(",", ".")), tevkifat: Number(oranlar.tevkifat.replace(",", ".")), stopaj: Number(oranlar.stopaj.replace(",", ".")) };
  const kalemler = satirlar.map((s) => ({ ad: s.ad.trim() || "Kalem", kurus: kurusaCevir(s.tutar) ?? 0 }));
  const tutarHatali = satirlar.some((s) => kurusaCevir(s.tutar) === null);
  const oranHatali = [o.kdv, o.tevkifat, o.stopaj].some((v) => !Number.isFinite(v) || v < 0 || v > 100);
  const sonuc = oranHatali ? null : smmHesapla(kalemler, o);

  function kaydet() {
    setMesaj("");
    basla(async () => {
      const s = await smmKaydet(kayit?.id ?? "", { ad, oranlar: o, kalemler, not, dosyaId: dosya.id });
      if (s.hata) setMesaj(s.hata);
      else {
        setMesaj("Kaydedildi.");
        if (!kayit) { setAd(""); setNot(""); setSatirlar(VARSAYILAN_KALEMLER.map((a) => ({ ad: a, tutar: "" }))); if (!sabitDosya) setDosya({ id: "", ad: "" }); }
        yonlendirici.refresh();
      }
    });
  }
  async function ara(q: string) {
    setArama(q);
    setBulunan(await smmDosyaAra(q));
  }
  const dosyaDegisti = !!kayit && dosya.id !== (kayit.dosyaId ?? "");


  return (
    <div className="flex flex-col gap-3">
      <input value={ad} onChange={(e) => setAd(e.target.value)} placeholder="Hesabın adı (ör. Müvekkil adı / dosya özeti)" className="alan-bmw" aria-label="Hesabın adı" />

      <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-3">
        <div className="text-xs font-semibold text-white/55">Alacak kalemleri</div>
        {satirlar.map((s, i) => (
          <div key={i} className="flex flex-col gap-2 sm:flex-row">
            <input value={s.ad} onChange={(e) => setSatirlar(satirlar.map((x, j) => (j === i ? { ...x, ad: e.target.value } : x)))} aria-label="Kalem adı" className="alan-bmw sm:flex-1" />
            <input value={s.tutar} inputMode="decimal" onChange={(e) => setSatirlar(satirlar.map((x, j) => (j === i ? { ...x, tutar: e.target.value } : x)))} placeholder="0,00" aria-label={`${s.ad} tutarı`} className="alan-bmw sm:w-44 sm:text-right" />
            <button type="button" onClick={() => setSatirlar(satirlar.filter((_, j) => j !== i))} disabled={satirlar.length <= 1} className="min-h-11 rounded-lg px-3 text-sm text-white/55 hover:text-white disabled:opacity-30">Kaldır</button>
          </div>
        ))}
        {tutarHatali && <p className="text-sm text-red-300">Tutar anlaşılamadı; örnek: 21.418,09</p>}
        <button type="button" onClick={() => setSatirlar([...satirlar, { ad: "", tutar: "" }])} className="min-h-11 self-start rounded-lg bg-white/[0.06] px-3 text-sm text-white/75 hover:text-white">+ Kalem ekle</button>
      </div>

      <details className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
        <summary className="min-h-9 cursor-pointer text-sm text-white/70">Oranlar: KDV %{oranlar.kdv} · KDV tevkifatı %{oranlar.tevkifat} · Stopaj %{oranlar.stopaj}</summary>
        <div className="mt-2 flex flex-col gap-2">
          {([["kdv", "KDV oranı (%)"], ["tevkifat", "KDV tevkifatı oranı (%)"], ["stopaj", "Stopaj oranı (%)"]] as const).map(([k, e]) => (
            <label key={k} className="flex items-center justify-between gap-3 text-sm text-white/70">{e}
              <input value={oranlar[k]} inputMode="decimal" onChange={(ev) => setOranlar({ ...oranlar, [k]: ev.target.value })} className="alan-bmw w-28 text-right" />
            </label>
          ))}
          <button type="button" onClick={() => setOranlar({ kdv: String(VARSAYILAN_ORANLAR.kdv), tevkifat: String(VARSAYILAN_ORANLAR.tevkifat), stopaj: String(VARSAYILAN_ORANLAR.stopaj) })} className="min-h-11 self-start rounded-lg bg-white/[0.06] px-3 text-sm text-white/75">Varsayılana dön</button>
        </div>
      </details>

      {oranHatali && <p className="text-sm text-red-300">Oranlar 0 ile 100 arasında olmalı.</p>}
      {sonuc && (
        <dl className="glass flex flex-col divide-y divide-white/10 rounded-2xl px-4 py-1 text-sm">
          {([
            ["Makbuza esas tutar", sonuc.makbuzaEsas, false],
            ["KDV hariç tutar", sonuc.kdvHaric, false],
            ["KDV tutarı", sonuc.kdv, false],
            ["Stopaj tutarı", sonuc.stopaj, false],
            ["KDV tevkifatı", sonuc.tevkifat, false],
            ["İcraya eksik ödenecek", sonuc.icrayaEksik, true],
            ["Bizim hesaba geçecek net vekalet ücreti", sonuc.net, true],
          ] as const).map(([e, v, vurgu]) => (
            <div key={e} className={`flex items-baseline justify-between gap-3 py-2 ${vurgu ? "font-semibold text-white" : "text-white/75"}`}>
              <dt>{e}</dt><dd className="whitespace-nowrap tabular-nums">{tl(v)}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-3">
        <div className="text-xs font-semibold text-white/55">Dosyaya özgüle (isteğe bağlı)</div>
        {dosya.id ? (
          <div className="flex flex-wrap items-center gap-2 text-sm text-white">
            <span>{dosya.ad}</span>
            {!sabitDosya && <button type="button" onClick={() => setDosya({ id: "", ad: "" })} className="min-h-11 rounded-lg px-3 text-white/60 hover:text-white">Dosyadan ayır</button>}
          </div>
        ) : (
          <>
            <input value={arama} onChange={(e) => ara(e.target.value)} placeholder="Dosya no ya da KP numarası ara" className="alan-bmw" aria-label="Dosya ara" />
            {bulunan.map((d) => (
              <button key={d.id} type="button" onClick={() => { setDosya(d); setBulunan([]); setArama(""); }} className="min-h-11 rounded-lg bg-white/[0.06] px-3 text-left text-sm text-white">{d.ad}</button>
            ))}
            <p className="text-xs text-white/45">Bağlanmazsa hesap serbest kalır; sonradan bir dosyaya bağlanabilir.</p>
          </>
        )}
      </div>

      <input value={not} onChange={(e) => setNot(e.target.value)} placeholder="Not (isteğe bağlı)" className="alan-bmw" aria-label="Not" />

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={bekliyor || tutarHatali || oranHatali} onClick={kaydet} className="min-h-11 rounded-lg border border-[#c9a24a] bg-[#4a3a1a] px-4 text-sm font-semibold text-[#f3dca0] disabled:opacity-50">
          {kayit ? (dosyaDegisti ? "Düzeltmeyi kaydet (dosya değişecek)" : "Düzeltmeyi kaydet") : "Hesabı kaydet"}
        </button>
        {mesaj && <span className={`text-sm ${mesaj === "Kaydedildi." ? "text-emerald-300" : "text-red-300"}`}>{mesaj}</span>}
      </div>
    </div>
  );
}

// Kayıtlı hesabın üstündeki küçük işlemler: arşive al / geri getir, dosyadan ayır.
export function KayitIslemleri({ kayit }: { kayit: KayitliSmm }) {
  const yonlendirici = useRouter();
  const [bekliyor, basla] = useTransition();
  const [hata, setHata] = useState("");
  function yap(f: () => Promise<{ hata?: string }>) {
    setHata("");
    basla(async () => {
      const s = await f();
      if (s.hata) setHata(s.hata);
      else yonlendirici.refresh();
    });
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {kayit.dosyaId && <button type="button" disabled={bekliyor} onClick={() => yap(() => smmDosyaBagla(kayit.id, ""))} className="min-h-11 rounded-lg bg-white/[0.06] px-3 text-sm text-white/75">Dosyadan ayır</button>}
      <button type="button" disabled={bekliyor} onClick={() => yap(() => smmArsivle(kayit.id, !kayit.arsivde))} className="min-h-11 rounded-lg bg-white/[0.06] px-3 text-sm text-white/75">{kayit.arsivde ? "Arşivden çıkar" : "Arşive al"}</button>
      {hata && <span className="text-sm text-red-300">{hata}</span>}
    </div>
  );
}

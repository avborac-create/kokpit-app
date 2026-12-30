"use client";

import { useState } from "react";
import { avansDuzelt, avansEkle, avansIptalDegistir, devirKaydet, type AvansGirdisi } from "../actions";
import { donemAdi, TL } from "../hesap";
import { DUGME, DUGME_ANA, GIRDI, useEylem } from "../ortak";
import { MECRALAR, mecraAdi } from "../sabitler";

export type AvansKarti = { id: string; tur: string; tarih: string; tutar: number; aciklama: string | null; mecra: string | null; iptal: boolean; iptalEden: string | null; iz: { t: string; kim: string; ozet: string }[] };

function Form({ ilk, kaydet, vazgec, bekliyor }: { ilk: AvansGirdisi; kaydet: (g: AvansGirdisi) => void; vazgec?: () => void; bekliyor: boolean }) {
  const [g, setG] = useState(ilk);
  const alan = `${GIRDI} mt-1 block w-full`;
  const ET = "text-xs text-white/60";
  return (
    <div className="grid gap-2 rounded-lg bg-white/5 p-3 sm:max-w-md">
      <label className={ET}>Avansın alındığı tarih<input type="date" value={g.tarih} onChange={(e) => setG({ ...g, tarih: e.target.value })} className={alan} /></label>
      <label className={ET}>Tutar (₺)<input inputMode="decimal" value={g.tutar} onChange={(e) => setG({ ...g, tutar: e.target.value })} className={alan} /></label>
      <label className={ET}>Mecra
        <select value={g.mecra ?? ""} onChange={(e) => setG({ ...g, mecra: e.target.value })} className={alan}>
          <option value="" className="bg-slate-900">Seçin</option>
          {(g.mecra && !MECRALAR.includes(g.mecra) ? [g.mecra, ...MECRALAR] : MECRALAR).map((x) => (
            <option key={x} value={x} className="bg-slate-900">{x}</option>
          ))}
        </select>
      </label>
      <label className={ET}>Açıklama<input value={g.aciklama ?? ""} onChange={(e) => setG({ ...g, aciklama: e.target.value })} className={alan} /></label>
      <div className="flex gap-2">
        <button disabled={bekliyor} onClick={() => kaydet(g)} className={DUGME_ANA}>Avansı kaydet</button>
        {vazgec && <button onClick={vazgec} className={DUGME}>Vazgeç</button>}
      </div>
    </div>
  );
}

export function AvansDefteri({ kayitlar, durum, devir, bugunDonem, hedef }: { kayitlar: AvansKarti[]; durum: { devreden: number; avans: number; harcama: number; bakiye: number }; devir: { donem: string; tutar: number; iz: { t: string; kim: string; ozet: string }[] } | null; bugunDonem: string; hedef: string }) {
  const { bekliyor, hata, calistir } = useEylem();
  const [duzelt, setDuzelt] = useState<string | null>(null);
  const [izAcik, setIzAcik] = useState<string | null>(null);
  const [yeni, setYeni] = useState(false);
  const [devirAcik, setDevirAcik] = useState(false);
  const [dd, setDd] = useState(devir?.donem ?? bugunDonem);
  const [dt, setDt] = useState(devir ? String(devir.tutar).replace(".", ",") : "");
  const bugun = new Date().toISOString().slice(0, 10);
  const sayilmaz = (a: AvansKarti) => !!devir && a.tarih < `${devir.donem}-01`;
  const satir = "flex justify-between gap-2 px-3 py-2";
  return (
    <div>
      <div className="mb-3 divide-y divide-white/10 overflow-hidden rounded-xl border border-white/10 text-sm">
        <p className={satir}>
          <span className="text-white/60">Devreden avans{devir && ` (${donemAdi(devir.donem)})`} <button onClick={() => setDevirAcik(!devirAcik)} className="ml-1 text-xs text-sky-300">{devir ? "düzelt" : "gir"}</button></span>
          <b className="whitespace-nowrap">{TL(durum.devreden)}</b>
        </p>
        <p className={satir}><span className="text-white/60">Sonrasında alınan avans</span><b>{TL(durum.avans)}</b></p>
        <p className={satir}><span className="text-white/60">Harcama</span><b>{TL(durum.harcama)}</b></p>
        <p className={satir}><span className="text-white/60">Üzerimizdeki avans</span><b className={durum.bakiye < 0 ? "text-red-300" : "text-emerald-300"}>{TL(durum.bakiye)}</b></p>
      </div>
      {devirAcik && (
        <div className="mb-3 grid gap-2 rounded-lg bg-white/5 p-3 sm:max-w-md">
          <label className="text-xs text-white/60">Hangi aydan itibaren<input type="month" value={dd} onChange={(e) => setDd(e.target.value)} className={`${GIRDI} mt-1 block w-full`} /></label>
          <label className="text-xs text-white/60">Devreden tutar (büro size borçluysa eksi)<input value={dt} onChange={(e) => setDt(e.target.value)} className={`${GIRDI} mt-1 block w-full`} /></label>
          <div className="flex gap-2">
            <button disabled={bekliyor} onClick={() => calistir(() => devirKaydet(dd, dt, hedef), () => setDevirAcik(false))} className={DUGME_ANA}>Kaydet</button>
            <button onClick={() => setDevirAcik(false)} className={DUGME}>Vazgeç</button>
          </div>
          {devir?.iz.map((i, n) => <p key={n} className="text-xs text-white/45">{i.kim} · {i.ozet}</p>)}
        </div>
      )}
      <div className="mb-3">
        {yeni ? (
          <Form ilk={{ tur: "AVANS", tarih: bugun, tutar: "", aciklama: "" }} bekliyor={bekliyor} vazgec={() => setYeni(false)} kaydet={(g) => calistir(() => avansEkle(g, hedef), () => setYeni(false))} />
        ) : (
          <button onClick={() => setYeni(true)} className={`${DUGME_ANA} px-5 py-2.5`}>+ Avans aldım</button>
        )}
      </div>
      {hata && <p className="mb-2 text-sm text-red-300">{hata}</p>}
      <div className="overflow-x-auto rounded-xl border border-white/10">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-white/50"><tr><th className="px-3 py-2">Tarih</th><th className="px-3 py-2 text-right">Tutar</th><th className="px-3 py-2">Mecra</th><th className="px-3 py-2">Açıklama</th><th className="px-3 py-2"></th></tr></thead>
          <tbody>
            {kayitlar.map((a) => (
              <>
                <tr key={a.id} className={`border-t border-white/10 ${a.iptal ? "opacity-45 line-through" : sayilmaz(a) ? "opacity-45" : ""}`}>
                  <td className="px-3 py-2 whitespace-nowrap">{new Date(a.tarih).toLocaleDateString("tr-TR")}{a.tarih > bugun && <span className="ml-1 text-[10px] text-white/50">(ileri tarihli, henüz sayılmaz)</span>}{sayilmaz(a) && <span className="ml-1 text-[10px] text-white/50">(devirden önce)</span>}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">{TL(a.tutar)}</td>
                  <td className="px-3 py-2 whitespace-nowrap text-white/60">{a.mecra || a.tur === "AVANS" ? mecraAdi(a.mecra) : ""}</td>
                  <td className="px-3 py-2">{a.aciklama}</td>
                  <td className="px-3 py-2 whitespace-nowrap text-xs">
                    {!a.iptal && <button onClick={() => setDuzelt(duzelt === a.id ? null : a.id)} className="mr-2 text-white/70 hover:text-white">düzelt</button>}
                    <button disabled={bekliyor} onClick={() => calistir(() => avansIptalDegistir(a.id))} className="mr-2 text-white/70 hover:text-white">{a.iptal ? "iptali geri al" : "iptal et"}</button>
                    <button onClick={() => setIzAcik(izAcik === a.id ? null : a.id)} className="text-white/45 hover:text-white/80">iz</button>
                  </td>
                </tr>
                {izAcik === a.id && (
                  <tr key={a.id + "i"} className="bg-white/5 text-xs text-white/60"><td colSpan={5} className="px-3 py-2">{a.iz.map((i, n) => <p key={n}>{new Date(i.t).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })} · {i.kim} · {i.ozet}</p>)}</td></tr>
                )}
                {duzelt === a.id && (
                  <tr key={a.id + "d"}><td colSpan={5} className="p-2"><Form ilk={{ tur: a.tur === "ACILIS" ? "ACILIS" : "AVANS", tarih: a.tarih, tutar: String(a.tutar).replace(".", ","), aciklama: a.aciklama ?? "", mecra: a.mecra ?? "" }} bekliyor={bekliyor} vazgec={() => setDuzelt(null)} kaydet={(g) => calistir(() => avansDuzelt(a.id, g), () => setDuzelt(null))} /></td></tr>
                )}
              </>
            ))}
            {kayitlar.length === 0 && <tr><td colSpan={5} className="px-3 py-6 text-center text-white/45">Henüz avans girişi yok.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

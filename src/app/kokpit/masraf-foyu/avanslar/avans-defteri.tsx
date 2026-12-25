"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { avansDuzelt, avansEkle, avansIptalDegistir, type AvansGirdisi } from "../actions";
import { TL } from "../hesap";
import { DUGME, DUGME_ANA, GIRDI, useEylem } from "../ortak";
import { MECRALAR, mecraAdi } from "../sabitler";

export type AvansKarti = { id: string; tur: string; tarih: string; tutar: number; aciklama: string | null; mecra: string | null; iptal: boolean; iptalEden: string | null; iz: { t: string; kim: string; ozet: string }[] };

function Form({ ilk, kaydet, vazgec, bekliyor }: { ilk: AvansGirdisi; kaydet: (g: AvansGirdisi) => void; vazgec?: () => void; bekliyor: boolean }) {
  const [g, setG] = useState(ilk);
  return (
    <div className="grid gap-2 rounded-lg bg-white/5 p-2 sm:grid-cols-3 lg:grid-cols-6">
      <select value={g.tur ?? "AVANS"} onChange={(e) => setG({ ...g, tur: e.target.value as "AVANS" | "ACILIS" })} className={GIRDI}>
        <option value="AVANS" className="bg-slate-900">Avans aldım</option>
        <option value="ACILIS" className="bg-slate-900">Açılış / düzeltme (eksi olabilir)</option>
      </select>
      <input type="date" value={g.tarih} onChange={(e) => setG({ ...g, tarih: e.target.value })} className={GIRDI} />
      <input inputMode="decimal" value={g.tutar} onChange={(e) => setG({ ...g, tutar: e.target.value })} placeholder="Tutar (₺)" className={GIRDI} />
      <select value={g.mecra ?? ""} onChange={(e) => setG({ ...g, mecra: e.target.value })} className={GIRDI} aria-label="Mecra">
        <option value="" className="bg-slate-900">Mecra seçin</option>
        {(g.mecra && !MECRALAR.includes(g.mecra) ? [g.mecra, ...MECRALAR] : MECRALAR).map((x) => (
          <option key={x} value={x} className="bg-slate-900">{x}</option>
        ))}
      </select>
      <input value={g.aciklama ?? ""} onChange={(e) => setG({ ...g, aciklama: e.target.value })} placeholder="Açıklama (ör. Enpara'ya geldi)" className={GIRDI} />
      <div className="flex gap-2">
        <button disabled={bekliyor} onClick={() => kaydet(g)} className={DUGME_ANA}>Kaydet</button>
        {vazgec && <button onClick={vazgec} className={DUGME}>Vazgeç</button>}
      </div>
    </div>
  );
}

export function AvansDefteri({ kayitlar, durum, kisiler, hedef, yonetici }: { kayitlar: AvansKarti[]; durum: { avans: number; harcama: number; bakiye: number }; kisiler: { id: string; ad: string }[]; hedef: string; yonetici: boolean }) {
  const router = useRouter();
  const { bekliyor, hata, calistir } = useEylem();
  const [duzelt, setDuzelt] = useState<string | null>(null);
  const [izAcik, setIzAcik] = useState<string | null>(null);
  const bugun = new Date().toISOString().slice(0, 10);
  return (
    <div>
      {yonetici && kisiler.length > 1 && (
        <select value={hedef} onChange={(e) => router.push(`/kokpit/masraf-foyu/avanslar?kisi=${e.target.value}`)} className={`${GIRDI} mb-3`}>
          {kisiler.map((k) => (
            <option key={k.id} value={k.id} className="bg-slate-900">{k.ad}</option>
          ))}
        </select>
      )}
      <div className="mb-3 grid gap-2 sm:grid-cols-3">
        <div className="glass rounded-xl p-3"><p className="text-xs text-white/50">Toplam avans</p><p className="text-lg font-semibold text-white">{TL(durum.avans)}</p></div>
        <div className="glass rounded-xl p-3"><p className="text-xs text-white/50">Föylerdeki harcama</p><p className="text-lg font-semibold text-white">{TL(durum.harcama)}</p></div>
        <div className="glass rounded-xl p-3"><p className="text-xs text-white/50">Üzerimizdeki güncel avans</p><p className={`text-lg font-semibold ${durum.bakiye < 0 ? "text-red-300" : "text-emerald-300"}`}>{TL(durum.bakiye)}</p></div>
      </div>
      <div className="mb-3">
        <Form ilk={{ tur: "AVANS", tarih: bugun, tutar: "", aciklama: "" }} bekliyor={bekliyor} kaydet={(g) => calistir(() => avansEkle(g, hedef))} />
      </div>
      {hata && <p className="mb-2 text-sm text-red-300">{hata}</p>}
      <div className="glass overflow-x-auto rounded-xl">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-white/50"><tr><th className="px-3 py-2">Tarih</th><th className="px-3 py-2">Tür</th><th className="px-3 py-2">Mecra</th><th className="px-3 py-2">Açıklama</th><th className="px-3 py-2 text-right">Tutar</th><th className="px-3 py-2"></th></tr></thead>
          <tbody>
            {kayitlar.map((a) => (
              <>
                <tr key={a.id} className={`border-t border-white/10 ${a.iptal ? "opacity-45 line-through" : ""}`}>
                  <td className="px-3 py-2 whitespace-nowrap">{new Date(a.tarih).toLocaleDateString("tr-TR")}{a.tarih > bugun && <span className="ml-1 text-[10px] text-white/50">(ileri tarihli, henüz sayılmaz)</span>}</td>
                  <td className="px-3 py-2 text-white/60">{a.tur === "ACILIS" ? "Açılış/düzeltme" : "Avans"}</td>
                  <td className="px-3 py-2 whitespace-nowrap text-white/60">{a.mecra || a.tur === "AVANS" ? mecraAdi(a.mecra) : ""}</td>
                  <td className="px-3 py-2">{a.aciklama}</td>
                  <td className="px-3 py-2 text-right whitespace-nowrap">{TL(a.tutar)}</td>
                  <td className="px-3 py-2 whitespace-nowrap text-xs">
                    {!a.iptal && <button onClick={() => setDuzelt(duzelt === a.id ? null : a.id)} className="mr-2 text-white/70 hover:text-white">düzelt</button>}
                    <button disabled={bekliyor} onClick={() => calistir(() => avansIptalDegistir(a.id))} className="mr-2 text-white/70 hover:text-white">{a.iptal ? "iptali geri al" : "iptal et"}</button>
                    <button onClick={() => setIzAcik(izAcik === a.id ? null : a.id)} className="text-white/45 hover:text-white/80">iz</button>
                  </td>
                </tr>
                {izAcik === a.id && (
                  <tr key={a.id + "i"} className="bg-white/5 text-xs text-white/60"><td colSpan={6} className="px-3 py-2">{a.iz.map((i, n) => <p key={n}>{new Date(i.t).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" })} · {i.kim} · {i.ozet}</p>)}</td></tr>
                )}
                {duzelt === a.id && (
                  <tr key={a.id + "d"}><td colSpan={6} className="p-2"><Form ilk={{ tur: a.tur === "ACILIS" ? "ACILIS" : "AVANS", tarih: a.tarih, tutar: String(a.tutar).replace(".", ","), aciklama: a.aciklama ?? "", mecra: a.mecra ?? "" }} bekliyor={bekliyor} vazgec={() => setDuzelt(null)} kaydet={(g) => calistir(() => avansDuzelt(a.id, g), () => setDuzelt(null))} /></td></tr>
                )}
              </>
            ))}
            {kayitlar.length === 0 && <tr><td colSpan={6} className="px-3 py-6 text-center text-white/45">Henüz avans girişi yok.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-white/45">Eski föylerden gelen eksi/artı devir için &quot;Açılış / düzeltme&quot; türüyle tek satır girilir. Teslim edilmiş föylerin dondurulmuş hesabı, buradaki sonraki değişikliklerle bozulmaz.</p>
    </div>
  );
}

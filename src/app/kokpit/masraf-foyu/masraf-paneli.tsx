"use client";

import { useState } from "react";
import { satirDuzelt, satirEkle, type SatirGirdisi } from "./actions";
import { TL } from "./hesap";
import { DUGME, DUGME_ANA, GIRDI, useEylem } from "./ortak";
import { turBul, type IsTuruTanimi } from "./sabitler";

export type Dokum = { kalem: string; tutar: string; not?: string }[];
export type PanelBaslangic = {
  satirId?: string;
  tur: IsTuruTanimi;
  tarih: string;
  aciklama: string;
  dosyaBilgisi: string;
  muvekkil: string;
  karsiTaraf: string;
  isKonusu: string;
  dokum: Dokum;
};

const bugun = () => new Date().toISOString().slice(0, 10);
const sayiYap = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));
const trTarih = (t: string) => (t ? new Date(t).toLocaleDateString("tr-TR") : "…");

export function yeniPanel(turK: string): PanelBaslangic {
  const tur = turBul(turK)!;
  const t = bugun();
  return { tur, tarih: t, aciklama: tur.baslik(trTarih(t)), dosyaBilgisi: "", muvekkil: "", karsiTaraf: "", isKonusu: "", dokum: [] };
}

// Yan panel: masraf turune ozgu giris; satirin icindeki harcama dokumu burada girilir, satir tutari dokumun toplamidir.
export function MasrafPaneli({ foyId, baslangic, kapat }: { foyId: string; baslangic: PanelBaslangic; kapat: () => void }) {
  const { bekliyor, hata, calistir } = useEylem();
  const [p, setP] = useState(baslangic);
  const toplam = p.dokum.reduce((a, d) => a + (Number.isFinite(sayiYap(d.tutar)) ? sayiYap(d.tutar) : 0), 0);
  const alan = (k: keyof PanelBaslangic) => (e: React.ChangeEvent<HTMLInputElement>) => setP({ ...p, [k]: e.target.value });
  const kalemEkle = (kalem = "") => setP({ ...p, dokum: [...p.dokum, { kalem, tutar: "" }] });
  const kalemDegis = (i: number, k: "kalem" | "tutar" | "not", v: string) => setP({ ...p, dokum: p.dokum.map((d, n) => (n === i ? { ...d, [k]: v } : d)) });

  function kaydet() {
    const g: SatirGirdisi = {
      tarih: p.tarih, aciklama: p.aciklama, tutar: String(toplam), siklik: "TEK", isTuru: p.tur.k, dokum: p.dokum,
      isKonusu: p.isKonusu, muvekkil: p.muvekkil, karsiTaraf: p.karsiTaraf, dosyaBilgisi: p.dosyaBilgisi,
    };
    calistir(() => (p.satirId ? satirDuzelt(p.satirId, g) : satirEkle(foyId, g)), kapat);
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={kapat}>
      <aside onClick={(e) => e.stopPropagation()} className="h-full w-full max-w-md overflow-y-auto border-l border-white/15 bg-slate-950 p-4 text-sm text-white shadow-2xl">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-white/50">{p.satirId ? "Masrafı düzelt" : "Yeni masraf"}</p>
            <h2 className="text-lg font-semibold">{p.tur.ad} masrafı</h2>
          </div>
          <button onClick={kapat} className="text-white/60 hover:text-white" aria-label="Kapat">✕</button>
        </div>

        <div className="grid gap-2">
          <label className="text-xs text-white/60">Tarih
            <input type="date" value={p.tarih} onChange={alan("tarih")} className={`${GIRDI} mt-1 block w-full`} />
          </label>
          <label className="text-xs text-white/60">Satır başlığı
            <input value={p.aciklama} onChange={alan("aciklama")} className={`${GIRDI} mt-1 block w-full`} />
          </label>
          <label className="text-xs text-white/60">{p.tur.dosyaEtiketi}
            <input value={p.dosyaBilgisi} onChange={alan("dosyaBilgisi")} className={`${GIRDI} mt-1 block w-full`} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-white/60">Müvekkil<input value={p.muvekkil} onChange={alan("muvekkil")} className={`${GIRDI} mt-1 block w-full`} /></label>
            <label className="text-xs text-white/60">Karşı taraf<input value={p.karsiTaraf} onChange={alan("karsiTaraf")} className={`${GIRDI} mt-1 block w-full`} /></label>
          </div>
          {p.tur.konuEtiketi && (
            <label className="text-xs text-white/60">{p.tur.konuEtiketi}
              <input value={p.isKonusu} onChange={alan("isKonusu")} className={`${GIRDI} mt-1 block w-full`} />
            </label>
          )}
        </div>

        <h3 className="mb-1 mt-4 text-sm font-medium">Harcama dökümü</h3>
        <div className="mb-2 flex flex-wrap gap-1">
          {p.tur.kalemler.filter((k) => !p.dokum.some((d) => d.kalem === k)).map((k) => (
            <button key={k} onClick={() => kalemEkle(k)} className="rounded-full border border-white/20 px-2 py-0.5 text-xs text-white/70 hover:bg-white/10">+ {k}</button>
          ))}
          <button onClick={() => kalemEkle()} className="rounded-full border border-white/20 px-2 py-0.5 text-xs text-white/70 hover:bg-white/10">+ Başka kalem</button>
        </div>
        {p.dokum.map((d, i) => (
          <div key={i} className="mb-1 grid grid-cols-[1fr_6rem_auto] gap-1">
            <input value={d.kalem} onChange={(e) => kalemDegis(i, "kalem", e.target.value)} placeholder="Kalem" className={GIRDI} />
            <input inputMode="decimal" value={d.tutar} onChange={(e) => kalemDegis(i, "tutar", e.target.value)} placeholder="₺" className={`${GIRDI} text-right`} />
            <button onClick={() => setP({ ...p, dokum: p.dokum.filter((_, n) => n !== i) })} className="px-1 text-white/50 hover:text-red-300" aria-label="Kalemi çıkar">✕</button>
            <input value={d.not ?? ""} onChange={(e) => kalemDegis(i, "not", e.target.value)} placeholder="Not (ops.)" className={`${GIRDI} col-span-3 text-xs`} />
          </div>
        ))}
        {p.dokum.length === 0 && <p className="text-xs text-amber-300">En az bir kalem ekleyin; satır tutarı kalemlerin toplamı olur.</p>}

        <div className="mt-3 flex items-center justify-between rounded-lg bg-white/10 p-2">
          <span>Satır toplamı</span>
          <b>{TL(toplam)}</b>
        </div>
        {hata && <p className="mt-2 text-sm text-red-300">{hata}</p>}
        <div className="mt-3 flex gap-2">
          <button disabled={bekliyor || p.dokum.length === 0} onClick={kaydet} className={DUGME_ANA}>Föye işle</button>
          <button onClick={kapat} className={DUGME}>Vazgeç</button>
        </div>
        <p className="mt-3 text-xs text-white/45">Yanlış girersen satırdan &quot;düzelt&quot; ya da &quot;iptal et&quot; yapabilirsin; eski değerler izde kalır.</p>
      </aside>
    </div>
  );
}

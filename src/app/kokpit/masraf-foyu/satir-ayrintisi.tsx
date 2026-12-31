"use client";

import { useState } from "react";
import { finansSorunBildir, girildiDegistir, satirIptalDegistir, teyitTamamla } from "./actions";
import { TL } from "./hesap";
import { DUGME, DUGME_ANA, GIRDI, useEylem } from "./ortak";
import { turBul } from "./sabitler";
import type { SatirKarti, Yetki } from "./foy-karti";

export const trZaman = (t: string) => new Date(t).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short" });

// Satira dokununca acilan sayfa (telefonda alttan, genis ekranda sagdan): dokum, duzeltme, finans islemleri, iz.
export function SatirAyrintisi({ s, sunuldu, yetki, duzelt, benzeri, kapat }: { s: SatirKarti; sunuldu: boolean; yetki: Yetki; duzelt: () => void; benzeri: () => void; kapat: () => void }) {
  const { bekliyor, hata, calistir } = useEylem();
  const [tarih, setTarih] = useState(s.tarih ?? "");
  const [sorun, setSorun] = useState(s.finansSorunu ?? "");
  const degisir = yetki.sahip && (!sunuldu || !!s.finansSorunu);
  const bilgiler = [
    ["Ana tür", s.anaTur],
    ["Alt tür", s.altTur],
    ["İşin konusu", s.isKonusu],
    ["Müvekkil", s.muvekkil],
    ["Karşı taraf", s.karsiTaraf],
    ["Esas / talimat", s.dosyaBilgisi],
    ["Sıklık", s.siklik === "TEKRAR" ? "Tekrar eden" : null],
    ["Girişi yapan", s.islendiEden],
  ].filter(([, v]) => v);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-end bg-black/60 sm:items-stretch" onClick={kapat}>
      <aside onClick={(e) => e.stopPropagation()} className="max-h-[85dvh] w-full overflow-y-auto rounded-t-2xl border-t border-white/15 bg-slate-950 p-4 pb-8 text-sm text-white shadow-2xl sm:max-h-none sm:max-w-md sm:rounded-none sm:border-l sm:border-t-0">
        <div className="mb-2 flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-white/50">{[s.tarih ? new Date(s.tarih).toLocaleDateString("tr-TR") : "Tarihsiz", turBul(s.isTuru)?.ad, s.iptal ? `iptal (${s.iptalEden ?? ""})` : null].filter(Boolean).join(" · ")}</p>
            <h2 className="text-lg font-semibold">{s.aciklama}</h2>
            <p className="text-xl font-semibold">{TL(s.tutar)}</p>
          </div>
          <button onClick={kapat} className="p-2 text-white/60 hover:text-white" aria-label="Kapat">✕</button>
        </div>

        {s.finansSorunu && <p className="mb-2 rounded-lg border border-red-400/40 bg-red-500/10 p-2 text-red-200">Finans sorunu ({s.finansSorunEden}): {s.finansSorunu}</p>}
        {bilgiler.map(([a, b]) => (
          <p key={a} className="flex justify-between gap-3 border-t border-white/10 py-1.5"><span className="text-white/50">{a}</span><span className="text-right">{b}</span></p>
        ))}
        {s.dokum.length > 0 && (
          <div className="mt-2 rounded-lg bg-white/5 p-2">
            <p className="mb-1 text-xs text-white/50">Harcama dökümü</p>
            {s.dokum.map((d, n) => (
              <p key={n} className="flex justify-between gap-3"><span>{d.kalem}{d.not ? ` · ${d.not}` : ""}</span><b>{TL(d.tutar)}</b></p>
            ))}
          </div>
        )}

        {degisir && s.teyitGerekli && !s.iptal && (
          <div className="mt-3 flex items-center gap-2">
            <input type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} className={GIRDI} aria-label="Masrafın tarihi" />
            <button disabled={bekliyor || !tarih} onClick={() => calistir(() => teyitTamamla(s.id, tarih), kapat)} className={DUGME}>Tarihi teyit et</button>
          </div>
        )}
        {yetki.sahip && !sunuldu && !s.iptal && (
          <button onClick={benzeri} className={`${DUGME_ANA} mt-3 w-full`}>Benzerini gir (kopyala)</button>
        )}
        {degisir && (
          <div className="mt-3 flex flex-wrap gap-2">
            {!s.iptal && <button onClick={duzelt} className={DUGME_ANA}>Düzelt</button>}
            <button disabled={bekliyor} onClick={() => calistir(() => satirIptalDegistir(s.id), kapat)} className={DUGME}>{s.iptal ? "İptali geri al" : "İptal et"}</button>
          </div>
        )}
        {sunuldu && yetki.islemci && !s.iptal && (
          <div className="mt-3">
            <button disabled={bekliyor} onClick={() => calistir(() => girildiDegistir(s.id), kapat)} className={DUGME}>{s.islendiEden ? "Giriş işaretini kaldır" : "Girişi yapıldı işaretle"}</button>
          </div>
        )}
        {sunuldu && yetki.finans && !s.iptal && (
          <div className="mt-3">
            <textarea value={sorun} onChange={(e) => setSorun(e.target.value)} rows={2} placeholder="Bu kalemde gördüğünüz sorun" className={`${GIRDI} w-full`} />
            <div className="mt-1 flex gap-2">
              <button disabled={bekliyor || !sorun.trim()} onClick={() => calistir(() => finansSorunBildir(s.id, sorun), kapat)} className={DUGME}>Sorun bildir</button>
              {s.finansSorunu && <button disabled={bekliyor} onClick={() => calistir(() => finansSorunBildir(s.id, ""), kapat)} className={DUGME}>Sorunu kaldır</button>}
            </div>
          </div>
        )}
        {hata && <p className="mt-2 text-red-300">{hata}</p>}

        <details className="mt-4 text-xs text-white/50">
          <summary className="cursor-pointer">Değişiklik izi</summary>
          {s.iz.map((i, n) => (
            <p key={n}>{trZaman(i.t)} · {i.kim} · {i.ozet}</p>
          ))}
        </details>
      </aside>
    </div>
  );
}

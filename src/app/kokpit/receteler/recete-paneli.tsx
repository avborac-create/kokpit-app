"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { maddeEkle, maddeIsaretle, maddeNotu, maddeUygulanmaz, receteArsivle } from "./actions";

export type ReceteMadde = { id: string; ustId: string | null; metin: string; tamam: boolean; uygulanmaz: boolean; not: string; iz: string };
export type ReceteVerisi = { id: string; ad: string; sablonMu: boolean; arsivde: boolean; maddeler: ReceteMadde[] };

// Sayim: "uygulanmaz" maddeler paydadan dusulur.
export function receteIlerleme(maddeler: ReceteMadde[]) {
  const sayilacak = maddeler.filter((m) => !m.uygulanmaz);
  return { tamam: sayilacak.filter((m) => m.tamam).length, toplam: sayilacak.length };
}

export function RecetePaneli({ recete, yoneticiMi }: { recete: ReceteVerisi; yoneticiMi: boolean }) {
  const yonlendirici = useRouter();
  const [hata, setHata] = useState("");
  const [yeni, setYeni] = useState("");
  const [notAcik, setNotAcik] = useState<string | null>(null);
  const [notMetni, setNotMetni] = useState("");
  const [bekliyor, basla] = useTransition();
  const sablon = recete.sablonMu;
  const duzenleyebilir = !sablon || yoneticiMi;

  function calistir(is: () => Promise<{ hata?: string }>) {
    setHata("");
    basla(async () => {
      const s = await is();
      if (s.hata) setHata(s.hata);
      else yonlendirici.refresh();
    });
  }

  const ustler = recete.maddeler.filter((m) => !m.ustId);
  const satir = (m: ReceteMadde, girinti: boolean) => (
    <li key={m.id} className={`border-b border-white/[0.07] ${girinti ? "ml-8" : ""}`}>
      <div className="flex items-start gap-3 py-2">
        {sablon ? (
          <span className="mt-1 h-5 w-5 shrink-0 rounded border-2 border-white/25" aria-hidden />
        ) : (
          <button
            type="button"
            role="checkbox"
            aria-checked={m.tamam}
            aria-label={m.metin}
            disabled={bekliyor || m.uygulanmaz}
            onClick={() => calistir(() => maddeIsaretle(m.id, !m.tamam))}
            className={`-m-2.5 grid h-11 w-11 shrink-0 place-items-center disabled:opacity-40`}
          >
            <span className={`grid h-5 w-5 place-items-center rounded border-2 text-xs text-white ${m.tamam ? "border-[#2f7be0] bg-[#2f7be0]" : "border-white/45"}`}>{m.tamam ? "✓" : ""}</span>
          </button>
        )}
        <div className="min-w-0 flex-1 pl-1.5">
          <p className={`text-sm leading-snug ${m.uygulanmaz ? "text-white/35 line-through" : m.tamam ? "text-white/50 line-through" : "text-white"}`}>{m.metin}</p>
          {m.uygulanmaz && <p className="text-xs text-white/45">Bu dosyada uygulanmaz</p>}
          {m.not && notAcik !== m.id && <p className="mt-1 whitespace-pre-wrap rounded bg-white/[0.06] px-2 py-1 text-xs text-white/75">📝 {m.not}</p>}
          {m.iz && <p className="mt-0.5 text-[11px] text-white/40">{m.iz}</p>}
          {notAcik === m.id && (
            <div className="mt-2 flex flex-col gap-2">
              <textarea value={notMetni} onChange={(e) => setNotMetni(e.target.value)} rows={2} className="alan-bmw" aria-label="Madde notu" />
              <div className="flex gap-2">
                <button type="button" className="rounded-lg bg-[var(--accent-soft)] px-3 py-2 text-sm text-[#8fb4e8]" onClick={() => { calistir(() => maddeNotu(m.id, notMetni)); setNotAcik(null); }}>Notu kaydet</button>
                <button type="button" className="px-3 py-2 text-sm text-white/55" onClick={() => setNotAcik(null)}>Vazgeç</button>
              </div>
            </div>
          )}
        </div>
        {!sablon && (
          <div className="flex shrink-0 gap-1 text-xs">
            <button type="button" className="min-h-9 rounded px-2 text-white/55 hover:text-white" onClick={() => { setNotAcik(m.id); setNotMetni(m.not); }}>Not</button>
            <button type="button" disabled={bekliyor} className="min-h-9 rounded px-2 text-white/55 hover:text-white" onClick={() => calistir(() => maddeUygulanmaz(m.id, !m.uygulanmaz))}>
              {m.uygulanmaz ? "Uygula" : "Uygulanmaz"}
            </button>
          </div>
        )}
      </div>
    </li>
  );

  const { tamam, toplam } = receteIlerleme(recete.maddeler);
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-white/60">{sablon ? "Şablon (kopyası alınarak kullanılır)" : `${tamam} / ${toplam} madde tamam`}</p>
        {duzenleyebilir && (
          <button type="button" disabled={bekliyor} className="min-h-9 rounded-lg px-3 text-sm text-white/55 hover:text-white" onClick={() => calistir(() => receteArsivle(recete.id, !recete.arsivde))}>
            {recete.arsivde ? "Arşivden çıkar" : "Arşive al"}
          </button>
        )}
      </div>
      {!sablon && toplam > 0 && (
        <div className="h-2 rounded bg-white/10"><div className="h-2 rounded bg-[#e0a93d]" style={{ width: `${Math.round((tamam / toplam) * 100)}%` }} /></div>
      )}
      <ul>
        {ustler.map((u) => (
          <div key={u.id}>
            {satir(u, false)}
            {recete.maddeler.filter((a) => a.ustId === u.id).map((a) => satir(a, true))}
          </div>
        ))}
      </ul>
      {duzenleyebilir && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <input value={yeni} onChange={(e) => setYeni(e.target.value)} onKeyDown={(e) => e.key === "Enter" && yeni.trim() && (calistir(() => maddeEkle(recete.id, yeni)), setYeni(""))} placeholder="Yeni madde ekle…" className="alan-bmw sm:flex-1" />
          <button type="button" disabled={bekliyor || !yeni.trim()} className="rounded-lg bg-[var(--accent-soft)] px-4 py-2 text-sm text-[#8fb4e8] disabled:opacity-40" onClick={() => { calistir(() => maddeEkle(recete.id, yeni)); setYeni(""); }}>Ekle</button>
        </div>
      )}
      {hata && <p className="text-sm text-red-300">{hata}</p>}
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { akisOlustur, akisSec, akisVarsayilanYap, turSec } from "../lib/actions";

const kutu = "rounded-lg border border-white/25 bg-black/20 px-2.5 py-1 text-xs font-semibold text-white outline-none focus:border-[var(--accent)]";
const dugme = "rounded-full border border-white/25 px-3 py-1 text-xs font-semibold text-white/75 hover:border-[#8fb4e8] hover:text-white disabled:opacity-30";

// Akis cizgisinin ustunde: dosya turu + o dosyada kullanilacak akis.
export function AkisSecimi({
  dosyaId,
  turler,
  turId,
  akislar,
  akis,
  varsayilanMi,
  yonetici,
}: {
  dosyaId: string;
  turler: { id: string; kod: string; etiket: string }[];
  turId: string | null;
  akislar: { anahtar: string; ad: string }[];
  akis: string;
  varsayilanMi: boolean; // secili akis bu turun varsayilani mi
  yonetici: boolean;
}) {
  const router = useRouter();
  const [bekliyor, baslat] = useTransition();
  const [hata, setHata] = useState<string | null>(null);
  const [yeniAd, setYeniAd] = useState<string | null>(null);
  const tur = turler.find((t) => t.id === turId);

  function calistir(is: () => Promise<{ hata?: string }>) {
    setHata(null);
    baslat(async () => {
      const s = await is();
      if (s.hata) setHata(s.hata);
      else router.refresh();
    });
  }

  return (
    <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-white/60">
      <label className="flex items-center gap-1.5">
        Tür
        <select
          value={turId ?? ""}
          disabled={bekliyor}
          className={kutu}
          onChange={(e) => {
            const yeni = turler.find((t) => t.id === e.target.value);
            if (yeni && window.confirm(`Dosya türü “${yeni.etiket}” olarak değiştirilsin mi?`)) calistir(() => turSec(dosyaId, yeni.id));
          }}
        >
          {!turId && <option value="">Seçilmedi</option>}
          {turler.map((t) => (
            <option key={t.id} value={t.id}>{t.etiket}</option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-1.5">
        Akış
        <select value={akis} disabled={bekliyor} className={kutu} onChange={(e) => calistir(() => akisSec(dosyaId, e.target.value))}>
          {akislar.map((a) => (
            <option key={a.anahtar} value={a.anahtar}>{a.ad}</option>
          ))}
        </select>
      </label>
      {yonetici && tur && !varsayilanMi && (
        <button type="button" disabled={bekliyor} className={dugme} onClick={() => calistir(() => akisVarsayilanYap(akis, tur.kod))}>
          “{tur.etiket}” için varsayılan yap
        </button>
      )}
      {yonetici &&
        (yeniAd === null ? (
          <button type="button" className={dugme} onClick={() => setYeniAd("")}>+ Yeni akış</button>
        ) : (
          <span className="flex flex-wrap items-center gap-1.5">
            <input autoFocus value={yeniAd} maxLength={40} onChange={(e) => setYeniAd(e.target.value)} placeholder="Akış adı (ör. İcra takip akışı)" className={`${kutu} min-w-[14rem] font-normal`} />
            <button
              type="button"
              disabled={bekliyor || !yeniAd.trim()}
              className={dugme}
              onClick={() =>
                calistir(async () => {
                  const s = await akisOlustur(dosyaId, yeniAd);
                  if (!s.hata) setYeniAd(null);
                  return s;
                })
              }
            >
              Oluştur
            </button>
            <button type="button" className={dugme} onClick={() => setYeniAd(null)}>Vazgeç</button>
          </span>
        ))}
      {hata && <span className="text-[#ff7a70]">{hata}</span>}
    </div>
  );
}

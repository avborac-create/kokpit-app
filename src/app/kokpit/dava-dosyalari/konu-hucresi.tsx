"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { dosyaAlanlariniGuncelle } from "@/modules/dava-dosyasi/lib/actions";

// Listede davanın konusunu yerinde ekler/değiştirir. Temizle + Kaydet konuyu kaldırır; son kayıt "Geri al" ile döner.
export function KonuHucresi({ dosyaId, konu, kutuAdi, oneriler }: { dosyaId: string; konu: string; kutuAdi: string; oneriler: string[] }) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [deger, setDeger] = useState(konu);
  const [onceki, setOnceki] = useState<string | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [bekliyor, basla] = useTransition();

  function yaz(yeni: string, geriAlinacak: string | null) {
    setHata(null);
    basla(async () => {
      try {
        await dosyaAlanlariniGuncelle(dosyaId, { davaKonusu: yeni });
        setOnceki(geriAlinacak);
        setAcik(false);
        router.refresh();
      } catch {
        setHata("Kaydedilemedi, tekrar deneyin.");
      }
    });
  }

  if (!acik) {
    return (
      <div className="flex min-w-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            setDeger(konu);
            setAcik(true);
          }}
          title={konu ? `${kutuAdi}: ${konu} — değiştirmek için tıklayın` : `${kutuAdi} ekleyin`}
          className={konu ? "min-w-0 truncate rounded px-1 text-left font-medium text-white/85 hover:bg-white/10" : "rounded-full border border-dashed border-white/20 px-2 text-xs text-white/45 hover:text-white"}
        >
          {konu || "+ konu ekle"}
        </button>
        {onceki !== null && !bekliyor && (
          <button type="button" onClick={() => yaz(onceki, null)} className="shrink-0 text-xs text-[#8fb4e8] hover:underline">
            Geri al
          </button>
        )}
        {hata && <span className="text-xs text-red-400">{hata}</span>}
      </div>
    );
  }

  const kaydet = () => (deger.trim() === konu ? setAcik(false) : yaz(deger.trim(), konu));
  return (
    <div className="flex flex-col gap-1 whitespace-normal">
      <span className="text-xs text-white/50">{kutuAdi}</span>
      <input
        autoFocus
        value={deger}
        maxLength={120}
        disabled={bekliyor}
        aria-label={kutuAdi}
        onChange={(e) => setDeger(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") kaydet();
          if (e.key === "Escape") setAcik(false);
        }}
        placeholder="Seçin ya da yazın"
        className="w-full rounded border border-white/20 bg-transparent px-1 py-0.5 text-xs text-white"
      />
      {oneriler.length > 0 && (
        <select
          value=""
          disabled={bekliyor}
          aria-label="Hazır seçenekler"
          onChange={(e) => setDeger(e.target.value)}
          className="w-full rounded border border-white/20 bg-[#1c2432] px-1 py-0.5 text-xs text-white"
        >
          <option value="" disabled>Hazır seçenek…</option>
          {oneriler.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
      )}
      <div className="flex gap-3 text-xs">
        <button type="button" disabled={bekliyor} onClick={kaydet} className="font-semibold text-[#8fb4e8]">{bekliyor ? "Kaydediliyor…" : "Kaydet"}</button>
        <button type="button" onClick={() => setDeger("")} className="text-white/60">Temizle</button>
        <button type="button" onClick={() => setAcik(false)} className="text-white/60">Vazgeç</button>
      </div>
      {hata && <span className="text-xs text-red-400">{hata}</span>}
    </div>
  );
}

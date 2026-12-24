"use client";

import { useState, useTransition } from "react";
import { cantaDegistir } from "./actions";
import { LISTE_SIMGESI } from "./liste-simgesi";

type Liste = "HIZLI" | "SIK";


function Satir({ liste, baslik, aciklama, secili, bekliyor, degistir }: { liste: Liste; baslik: string; aciklama: string; secili: Liste[]; bekliyor: boolean; degistir: (l: Liste) => void }) {
  return (
    <button type="button" disabled={bekliyor} onClick={() => degistir(liste)} className="flex w-full items-start gap-2 rounded-md px-2.5 py-2 text-left hover:bg-white/10">
      <span aria-hidden="true" className="mt-0.5 w-4 text-[#f5b942]">{secili.includes(liste) ? "✓" : ""}</span>
      <span aria-hidden="true" className={`mt-0.5 w-4 ${LISTE_SIMGESI[liste].renk}`}>{LISTE_SIMGESI[liste].simge}</span>
      <span>
        <span className="block text-sm text-white">{baslik}</span>
        <span className="block text-xs text-white/50">{aciklama}</span>
      </span>
    </button>
  );
}

// Dosya kartindaki yildiz: acilan menuden dosya "Canta"daki Hizli Dosyalar / Sik Kullanilan Dosyalar listesine eklenir ya da cikarilir.
export function YildizDugmesi({ dosyaId, listeler, kucuk = false, sagaHizala = false }: { dosyaId: string; listeler: Liste[]; kucuk?: boolean; sagaHizala?: boolean }) {
  const [acik, acikAyarla] = useState(false);
  const [secili, seciliAyarla] = useState<Liste[]>(listeler);
  const [bekliyor, basla] = useTransition();
  // Baska bir yildiz (liste, ust cubuk, kart) ya da sunucu degisikligi yapinca burasi da guncellenir.
  const anahtar = [...listeler].sort().join(",");
  const [sonAnahtar, sonAnahtarAyarla] = useState(anahtar);
  if (anahtar !== sonAnahtar) {
    sonAnahtarAyarla(anahtar);
    seciliAyarla(anahtar ? (anahtar.split(",") as Liste[]) : []);
  }

  function degistir(liste: Liste) {
    const ekli = !secili.includes(liste);
    seciliAyarla(ekli ? [...secili, liste] : secili.filter((l) => l !== liste));
    basla(async () => {
      try {
        await cantaDegistir(dosyaId, liste, ekli);
      } catch {
        seciliAyarla(secili);
      }
    });
  }

  return (
    <span className="relative">
      <button
        type="button"
        aria-expanded={acik}
        title="Çantama ekle"
        onClick={() => acikAyarla(!acik)}
        className={`grid ${kucuk ? "h-6 w-6" : "h-7 w-7"} place-items-center rounded-md text-lg leading-none transition-colors hover:bg-white/10 ${secili.length ? "" : "text-white/45 hover:text-white/80"}`}
      >
        <span aria-hidden="true">
          {secili.length ? (["HIZLI", "SIK"] as Liste[]).filter((l) => secili.includes(l)).map((l) => <span key={l} className={LISTE_SIMGESI[l].renk}>{LISTE_SIMGESI[l].simge}</span>) : "☆"}
        </span>
        <span className="sr-only">Çantama ekle</span>
      </button>
      {acik && (
        <>
          <button type="button" aria-label="Kapat" className="fixed inset-0 z-40 cursor-default" onClick={() => acikAyarla(false)} />
          <div className={`absolute ${sagaHizala ? "right-0" : "left-0"} top-8 z-50 w-64 rounded-lg border border-white/15 bg-[#2c3040] p-1.5 shadow-xl`}>
            <Satir secili={secili} bekliyor={bekliyor} degistir={degistir} liste="HIZLI" baslik="Hızlı Dosyalar'a gönder" aciklama="Geçici; elinizin altında dursun" />
            <Satir secili={secili} bekliyor={bekliyor} degistir={degistir} liste="SIK" baslik="Sık Kullanılan Dosyalar'a ekle" aciklama="Kalıcı; siz çıkarana kadar durur" />
          </div>
        </>
      )}
    </span>
  );
}

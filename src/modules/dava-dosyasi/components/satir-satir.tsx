"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";

// Yeni dosya açılışında "satır satır ilerleme": her bölüm bir satır, biri açık. Alanlar kapalıyken de formda
// kalır (yalnız gizlenir), bu yüzden gönderilen veri klasik görünümle birebir aynıdır.
type Baglam = { acikMi: boolean; aktif: string | null; setAktif: (a: string | null) => void; sonraki: (a: string) => void };
const SatirBaglami = createContext<Baglam | null>(null);

const ANAHTAR = "kokpit-yeni-dosya-gorunumu";
const abone = (f: () => void) => {
  window.addEventListener(ANAHTAR, f);
  return () => window.removeEventListener(ANAHTAR, f);
};
const oku = () => {
  try {
    return localStorage.getItem(ANAHTAR) !== "klasik";
  } catch {
    return true;
  }
};

export function SatirSatirListe({ etkin, children }: { etkin: boolean; children: React.ReactNode }) {
  const secim = useSyncExternalStore(abone, oku, () => true);
  const acikMi = etkin && secim;
  const [aktif, setAktif] = useState<string | null>("muvekkil");
  const [sayi, setSayi] = useState({ tamam: 0, toplam: 0 });
  const kok = useRef<HTMLDivElement>(null);

  const sonraki = useCallback((simdiki: string) => {
    const adimlar = [...(kok.current?.querySelectorAll<HTMLElement>("[data-adim]") ?? [])];
    const sira = adimlar.findIndex((e) => e.dataset.adim === simdiki);
    const hedef = adimlar.slice(sira + 1).find((e) => e.dataset.dolu !== "1") ?? adimlar[sira + 1];
    setAktif(hedef?.dataset.adim ?? null);
  }, []);

  useEffect(() => {
    const el = kok.current;
    if (!el || !acikMi) return;
    const say = () => {
      const adimlar = [...el.querySelectorAll<HTMLElement>("[data-adim]")];
      const tamam = adimlar.filter((e) => e.dataset.dolu === "1").length;
      setSayi((o) => (o.tamam === tamam && o.toplam === adimlar.length ? o : { tamam, toplam: adimlar.length }));
    };
    say();
    const gozlemci = new MutationObserver(say);
    gozlemci.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-dolu"] });
    return () => gozlemci.disconnect();
  }, [acikMi]);

  function gorunumDegistir() {
    try {
      localStorage.setItem(ANAHTAR, secim ? "klasik" : "satir");
    } catch {}
    window.dispatchEvent(new Event(ANAHTAR));
  }

  return (
    <SatirBaglami.Provider value={{ acikMi, aktif, setAktif, sonraki }}>
      {etkin && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {acikMi ? <p className="text-sm font-semibold text-[#9be8a8]">{sayi.tamam} / {sayi.toplam} tamam</p> : <span />}
          <button type="button" onClick={gorunumDegistir} className="text-xs text-white/55 hover:text-white hover:underline">
            {acikMi ? "Tüm alanları birlikte göster" : "Satır satır ilerle"}
          </button>
        </div>
      )}
      {acikMi && (
        <div aria-hidden className="mb-3 flex gap-1">
          {Array.from({ length: sayi.toplam }, (_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i < sayi.tamam ? "bg-[var(--link)]" : "bg-white/10"}`} />
          ))}
        </div>
      )}
      <div
        ref={kok}
        // Zorunlu bir alan kapalı satırdaysa tarayıcı gösteremez; o satırı aç.
        onInvalidCapture={(e) => {
          const adim = (e.target as HTMLElement).closest<HTMLElement>("[data-adim]")?.dataset.adim;
          if (adim) setAktif(adim);
        }}
      >
        {children}
      </div>
    </SatirBaglami.Provider>
  );
}

// Satırın özeti: içindeki doldurulmuş alanlardan okunur.
function ozetOku(el: HTMLElement): string {
  if (el.querySelector('input[name="musteriIds"]')) return el.querySelector("button span.truncate")?.textContent ?? "";
  const cipler = [...el.querySelectorAll<HTMLElement>("[data-cip]")].map((c) => c.dataset.cip ?? "");
  if (cipler.length) return cipler.join(", ");
  const parcalar: string[] = [];
  for (const alan of el.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>("select[name], textarea[name], input[name]")) {
    if (alan instanceof HTMLSelectElement) {
      if (alan.value) parcalar.push(alan.selectedOptions[0]?.textContent ?? "");
    } else if (alan.type !== "hidden" && alan.type !== "checkbox" && alan.type !== "radio" && alan.value.trim()) {
      parcalar.push(alan.value.trim());
    }
  }
  return parcalar.filter(Boolean).join(" · ");
}

export function Satir({ anahtar, baslik, children }: { anahtar: string; baslik: string; children: React.ReactNode }) {
  const baglam = useContext(SatirBaglami);
  const icerik = useRef<HTMLDivElement>(null);
  const [ozet, setOzet] = useState("");
  const acikMi = baglam?.acikMi ?? false;

  useEffect(() => {
    const el = icerik.current;
    if (!el || !acikMi) return;
    let kare = 0;
    const guncelle = () => {
      cancelAnimationFrame(kare);
      kare = requestAnimationFrame(() => setOzet(ozetOku(el)));
    };
    guncelle();
    const gozlemci = new MutationObserver(guncelle);
    gozlemci.observe(el, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ["value"] });
    el.addEventListener("input", guncelle);
    el.addEventListener("change", guncelle);
    return () => {
      cancelAnimationFrame(kare);
      gozlemci.disconnect();
      el.removeEventListener("input", guncelle);
      el.removeEventListener("change", guncelle);
    };
  }, [acikMi]);

  const aktif = baglam?.aktif === anahtar;
  if (!acikMi) return <div ref={icerik}>{children}</div>;
  return (
    <div data-adim={anahtar} data-dolu={ozet ? "1" : "0"} className={`mb-2 rounded-xl border ${aktif ? "border-[var(--link)] bg-white/[0.03]" : "border-white/10"}`}>
      <button type="button" aria-expanded={aktif} onClick={() => baglam?.setAktif(aktif ? null : anahtar)} className="flex w-full items-baseline gap-3 px-3 py-2.5 text-left">
        <span className={ozet ? "text-[#9be8a8]" : "text-white/35"}>{ozet ? "✓" : "○"}</span>
        <span className={`shrink-0 text-sm font-medium ${aktif ? "text-[var(--link)]" : "text-white/70"}`}>{baslik}</span>
        {!aktif && <span className="min-w-0 flex-1 break-words text-sm font-semibold text-white">{ozet}</span>}
        {!aktif && <span className="ml-auto text-xs text-white/40">{ozet ? "değiştir" : "doldur"}</span>}
      </button>
      <div ref={icerik} className={aktif ? "px-3 pb-3" : "hidden"}>
        {children}
        <button type="button" onClick={() => baglam?.sonraki(anahtar)} className="rounded-full bg-white/10 px-4 py-1.5 text-sm font-semibold text-white hover:bg-white/15">
          Devam ↓
        </button>
      </div>
    </div>
  );
}

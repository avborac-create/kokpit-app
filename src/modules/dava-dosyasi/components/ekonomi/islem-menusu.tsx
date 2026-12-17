"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";

// Defter satirinin tek "⋯" islem menusu (Material 3 / Fluent 2 veri tablosu kurali):
// Duzenle, Mahsup yap, Sil ... hepsi bu menunun icinde. Cocuklar HEP bagli kalir
// (menu kapaninca yalniz gizlenir) ki acilmis pencereler/durumlar kaybolmasin.
export function IslemMenusu({ children }: { children: ReactNode }) {
  const [acik, setAcik] = useState(false);
  const hazir = useSyncExternalStore(() => () => {}, () => true, () => false);
  const [konum, setKonum] = useState<{ top?: number; bottom?: number; right: number }>({ right: 0 });
  const dugme = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  // Sekme / sayfa degisince acik menu yetim kalmasin (sayfa degisince kapanir; sekme degisince panel zaten kaldirilir).
  const adres = usePathname();
  const [sonAdres, setSonAdres] = useState(adres);
  if (adres !== sonAdres) {
    setSonAdres(adres);
    setAcik(false);
  }

  useEffect(() => {
    if (!acik) return;
    const kapat = () => setAcik(false);
    const disTikla = (e: MouseEvent) => {
      const h = e.target as Node;
      if (!panel.current?.contains(h) && !dugme.current?.contains(h)) setAcik(false);
    };
    const tus = (e: KeyboardEvent) => e.key === "Escape" && setAcik(false);
    document.addEventListener("mousedown", disTikla);
    document.addEventListener("keydown", tus);
    window.addEventListener("resize", kapat);
    window.addEventListener("scroll", kapat, true);
    return () => {
      document.removeEventListener("mousedown", disTikla);
      document.removeEventListener("keydown", tus);
      window.removeEventListener("resize", kapat);
      window.removeEventListener("scroll", kapat, true);
    };
  }, [acik]);

  function degistir() {
    if (!acik && dugme.current) {
      const r = dugme.current.getBoundingClientRect();
      const right = Math.max(8, window.innerWidth - r.right);
      setKonum(r.bottom + 190 > window.innerHeight ? { bottom: window.innerHeight - r.top + 4, right } : { top: r.bottom + 4, right });
    }
    setAcik((a) => !a);
  }

  return (
    <>
      <button
        ref={dugme}
        type="button"
        onClick={degistir}
        aria-label="İşlemler"
        aria-haspopup="menu"
        aria-expanded={acik}
        className="inline-grid h-8 w-8 place-items-center rounded-lg text-lg leading-none text-white/70 hover:bg-white/10 hover:text-white"
      >
        ⋯
      </button>
      {hazir &&
        createPortal(
          <div
            ref={panel}
            role="menu"
            onClick={() => setAcik(false)}
            style={{ position: "fixed", ...konum, ...(acik ? {} : { display: "none" }) }}
            hidden={!acik}
            className={`popover islem-menusu z-[150] w-48 rounded-xl p-1 ${acik ? "" : "hidden"}`}
          >
            {children}
          </div>,
          document.body,
        )}
    </>
  );
}

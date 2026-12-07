"use client";

import { useSyncExternalStore, type ReactNode } from "react";

// Dosya ekonomisi sol menusu: bolumler tek tek katlanir, menunun tamami da gizlenir.
// Tercih bu bilgisayarda hatirlanir; hesap degistirirken ya da sayfayi yenileyince korunur.
const OLAY = "ekonomi-menu-degisti";
const ANAHTAR = "ekonomiMenu:";
const gecici = new Map<string, string>(); // tarayici depolamasi kapaliysa tercih sayfa acik kaldikca tutulur

function abone(bildir: () => void) {
  window.addEventListener(OLAY, bildir);
  window.addEventListener("storage", bildir);
  return () => {
    window.removeEventListener(OLAY, bildir);
    window.removeEventListener("storage", bildir);
  };
}

function oku(ad: string): string | null {
  try {
    return localStorage.getItem(ANAHTAR + ad) ?? gecici.get(ad) ?? null;
  } catch {
    return gecici.get(ad) ?? null;
  }
}

function useTercih(ad: string, varsayilan: boolean): [boolean, (deger: boolean) => void] {
  const kayit = useSyncExternalStore(abone, () => oku(ad), () => null);
  const yaz = (deger: boolean) => {
    gecici.set(ad, deger ? "1" : "0");
    try {
      localStorage.setItem(ANAHTAR + ad, deger ? "1" : "0");
    } catch {}
    window.dispatchEvent(new Event(OLAY));
  };
  return [kayit === null ? varsayilan : kayit === "1", yaz];
}

export function MenuBolumu({ baslik, varsayilanAcik, children }: { baslik: string; varsayilanAcik: boolean; children: ReactNode }) {
  const [acik, setAcik] = useTercih(baslik, varsayilanAcik);
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.04] p-1.5">
      <button
        type="button"
        onClick={() => setAcik(!acik)}
        aria-expanded={acik}
        className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-[13px] font-semibold uppercase tracking-wide text-white/65 hover:bg-white/[0.06] hover:text-white"
      >
        <span>{baslik}</span>
        <span aria-hidden className={`text-lg leading-none text-white/45 transition-transform ${acik ? "rotate-90" : ""}`}>
          ›
        </span>
      </button>
      {acik && <div className="mt-1 flex flex-wrap gap-0.5 lg:flex-col lg:flex-nowrap">{children}</div>}
    </div>
  );
}

export function MenuDuzeni({ menu, children }: { menu: ReactNode; children: ReactNode }) {
  const [acik, setAcik] = useTercih("tamami", true);
  return (
    <div className={acik ? "lg:grid lg:grid-cols-[18rem_minmax(0,1fr)] lg:items-start lg:gap-4" : ""}>
      <div className="mb-3 lg:mb-0">
        <button
          type="button"
          onClick={() => setAcik(!acik)}
          aria-expanded={acik}
          className="mb-2 flex items-center gap-2 rounded-lg border border-white/15 px-3 py-1.5 text-sm font-medium text-white/80 hover:bg-white/[0.08] hover:text-white"
        >
          <span aria-hidden>☰</span>
          {acik ? "Menüyü gizle" : "Menüyü göster"}
        </button>
        {acik && (
          <nav aria-label="Dosya ekonomisi menüsü" className="space-y-2.5">
            {menu}
          </nav>
        )}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

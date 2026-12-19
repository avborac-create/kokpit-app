"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";

// Dosya ekonomisi sol menusu: bolumler katlanir, menunun tamami gizlenir, satirlar surukle-birakla siralanir.
// Tercihler bu bilgisayarda hatirlanir. Siralama yalniz gorunumu degistirir; hesap kodlari ayni kalir.
const OLAY = "ekonomi-menu-degisti";
const ANAHTAR = "ekonomiMenu:";
const SIRA = "sira";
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

function yaz(ad: string, deger: string | null) {
  if (deger === null) gecici.delete(ad);
  else gecici.set(ad, deger);
  try {
    if (deger === null) localStorage.removeItem(ANAHTAR + ad);
    else localStorage.setItem(ANAHTAR + ad, deger);
  } catch {}
  window.dispatchEvent(new Event(OLAY));
}

const useKayit = (ad: string) => useSyncExternalStore(abone, () => oku(ad), () => null);

function useTercih(ad: string, varsayilan: boolean): [boolean, (deger: boolean) => void] {
  const kayit = useKayit(ad);
  return [kayit === null ? varsayilan : kayit === "1", (deger) => yaz(ad, deger ? "1" : "0")];
}

function siralariCoz(kayit: string | null): Record<string, string[]> {
  try {
    return kayit ? JSON.parse(kayit) : {};
  } catch {
    return {};
  }
}

// Ayni gruptaki satirlar fareyle tutulup baska satirin uzerine birakilir.
export function SiraliListe({ grup, ogeler }: { grup: string; ogeler: { kimlik: string; dugum: ReactNode }[] }) {
  const sira = siralariCoz(useKayit(SIRA))[grup] ?? [];
  const [tutulan, setTutulan] = useState<string | null>(null);
  const [hedef, setHedef] = useState<string | null>(null);
  const yeri = (kimlik: string) => {
    const i = sira.indexOf(kimlik);
    return i < 0 ? sira.length : i;
  };
  const dizili = [...ogeler].sort((a, b) => yeri(a.kimlik) - yeri(b.kimlik));
  const bitir = () => {
    setTutulan(null);
    setHedef(null);
  };
  const birak = (uzerine: string) => {
    if (!tutulan || tutulan === uzerine) return bitir();
    const kimlikler = dizili.map((o) => o.kimlik);
    const yeniYer = kimlikler.indexOf(uzerine);
    kimlikler.splice(kimlikler.indexOf(tutulan), 1);
    kimlikler.splice(yeniYer, 0, tutulan);
    yaz(SIRA, JSON.stringify({ ...siralariCoz(oku(SIRA)), [grup]: kimlikler }));
    bitir();
  };
  return dizili.map((o) => (
    <div
      key={o.kimlik}
      draggable={ogeler.length > 1}
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", o.kimlik);
        setTutulan(o.kimlik);
      }}
      onDragOver={(e) => {
        if (!tutulan) return; // baska gruptan suruklenen satir buraya birakilamaz
        e.preventDefault();
        setHedef(o.kimlik);
      }}
      onDrop={(e) => {
        e.preventDefault();
        birak(o.kimlik);
      }}
      onDragEnd={bitir}
      title={ogeler.length > 1 ? "Sıralamak için tutup sürükleyin" : undefined}
      className={`group relative rounded-lg lg:w-full ${tutulan === o.kimlik ? "opacity-40" : ""} ${hedef === o.kimlik && tutulan !== o.kimlik ? "ring-2 ring-[var(--accent)]" : ""}`}
    >
      {o.dugum}
      {ogeler.length > 1 && (
        <span aria-hidden className="pointer-events-none absolute -left-1 top-1/2 hidden -translate-y-1/2 cursor-grab text-sm leading-none text-white/55 lg:group-hover:block">
          ⋮⋮
        </span>
      )}
    </div>
  ));
}

const SIMGELER = {
  muvekkil: { renk: "#8b5cf6", cizim: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0" },
  adliye: { renk: "#f59e0b", cizim: "M3 10 12 4l9 6M5 10v8m5-8v8m4-8v8m5-8v8M3 20h18" },
  karsi: { renk: "#ef4444", cizim: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm-6 9a6 6 0 0 1 12 0m1-15.5a3.5 3.5 0 0 1 0 6.5m2 3.5a6 6 0 0 1 3 5.5" },
  belge: { renk: "#3b82f6", cizim: "M6 3h8l5 5v13H6Zm8 0v5h5M9 13h7m-7 4h7" },
  anlasma: { renk: "#10b981", cizim: "M4 20l4-1L19 8l-3-3L5 16Zm10-13 3 3M13 20h7" },
  ayar: { renk: "#64748b", cizim: "M4 7h10m4 0h2M4 17h2m4 0h10M16 5v4M8 15v4" },
};

export function MenuBolumu({ baslik, simge, varsayilanAcik, children }: { baslik: string; simge: keyof typeof SIMGELER; varsayilanAcik: boolean; children: ReactNode }) {
  const [acik, setAcik] = useTercih(baslik, varsayilanAcik);
  const { renk, cizim } = SIMGELER[simge];
  return (
    <div className="eko-bolum rounded-2xl border border-white/15 bg-white/[0.06] p-2 shadow-lg shadow-black/20">
      <button
        type="button"
        onClick={() => setAcik(!acik)}
        aria-expanded={acik}
        className="eko-bolum-baslik flex w-full items-center gap-2.5 rounded-xl px-1.5 py-1 text-left text-[15px] font-semibold text-white hover:bg-white/[0.06]"
      >
        <span aria-hidden className="eko-bolum-simge grid size-8 shrink-0 place-items-center rounded-[10px] text-[#ffffff] shadow-sm" style={{ background: `linear-gradient(160deg, ${renk}, ${renk}b3)` }}>
          <svg viewBox="0 0 24 24" className="size-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d={cizim} />
          </svg>
        </span>
        <span className="min-w-0 flex-1">{baslik}</span>
        <span aria-hidden className={`text-xl leading-none text-white/55 transition-transform ${acik ? "rotate-90" : ""}`}>
          ›
        </span>
      </button>
      {acik && <div className="mt-1.5 flex flex-wrap gap-0.5 border-t border-white/10 pt-1.5 lg:flex-col lg:flex-nowrap">{children}</div>}
    </div>
  );
}

export function MenuDuzeni({ menu, children }: { menu: ReactNode; children: ReactNode }) {
  const [acik, setAcik] = useTercih("tamami", true);
  const siralandi = useKayit(SIRA) !== null;
  const ustDugme = "flex items-center gap-2 rounded-lg border border-white/15 px-3 py-1.5 text-sm font-medium text-white/80 hover:bg-white/[0.08] hover:text-white";
  return (
    <div className={acik ? "lg:grid lg:grid-cols-[var(--eko-menu-genislik,18rem)_minmax(0,1fr)] lg:items-start lg:gap-4" : ""}>
      <div className="mb-3 lg:mb-0">
        <div className="mb-2 flex flex-wrap gap-2">
          <button type="button" onClick={() => setAcik(!acik)} aria-expanded={acik} className={ustDugme}>
            <span aria-hidden>☰</span>
            {acik ? "Menüyü gizle" : "Menüyü göster"}
          </button>
          {acik && siralandi && (
            <button type="button" onClick={() => yaz(SIRA, null)} className={ustDugme}>
              Sıralamayı sıfırla
            </button>
          )}
        </div>
        {acik && (
          <nav aria-label="Dosya ekonomisi menüsü" className="eko-menu space-y-3">
            {menu}
          </nav>
        )}
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

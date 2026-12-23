"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type DragEvent, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { ParcaBaglami, type UstCubukParca } from "@/core/ui/ust-cubuk-baglami";

// "Ust Cubuk Cekmecesi": ust cubuktaki dugmeler tek bir yan cekmecede toplanir.
// Kullanici her dugme icin "Cubukta goster" der, satirlari surukleyerek siralar,
// "Varsayilana don" ile ilk haline doner. Tercih bu cihazda (localStorage) tutulur.
// Yedek yol: kayitli veriye dokunmaz; bozuk/eski kayit varsayilana duser.

export type UstCubukOgesiKimligi = "geri" | "ileri" | "gecmis" | "yenile" | "bildirim" | "yildiz" | "oneri" | "gorunum" | "empati";

const OGELER: { id: UstCubukOgesiKimligi; ad: string; parca?: UstCubukParca; kendiEtiketi?: boolean }[] = [
  { id: "geri", ad: "Geri al", parca: "geri" },
  { id: "ileri", ad: "Yinele", parca: "ileri" },
  { id: "gecmis", ad: "Son işlemler", parca: "gecmis" },
  { id: "yenile", ad: "Yenile" },
  { id: "bildirim", ad: "Bildirimler" },
  { id: "yildiz", ad: "Dosyayı yıldızla" },
  { id: "oneri", ad: "Öneri Yolla" },
  { id: "gorunum", ad: "Görünüm (tema)" },
  { id: "empati", ad: "Empati Yap", kendiEtiketi: true },
];
const VARSAYILAN_CUBUKTA: UstCubukOgesiKimligi[] = ["geri", "bildirim", "oneri"];
const ANAHTAR = "kokpit-ust-cubuk-v1";

type Tercih = { sira: UstCubukOgesiKimligi[]; cubukta: UstCubukOgesiKimligi[] };
const VARSAYILAN: Tercih = { sira: OGELER.map((o) => o.id), cubukta: VARSAYILAN_CUBUKTA };

const dinleyiciler = new Set<() => void>();
function oku(): string | null {
  try {
    return localStorage.getItem(ANAHTAR);
  } catch {
    return null;
  }
}
function abone(d: () => void) {
  dinleyiciler.add(d);
  return () => dinleyiciler.delete(d);
}
function yaz(t: Tercih | null) {
  try {
    if (t) localStorage.setItem(ANAHTAR, JSON.stringify(t));
    else localStorage.removeItem(ANAHTAR);
  } catch {
    // localStorage erisilemez - sessizce yok say
  }
  dinleyiciler.forEach((d) => d());
}
function coz(ham: string | null): Tercih {
  if (!ham) return VARSAYILAN;
  try {
    const j = JSON.parse(ham) as Partial<Tercih>;
    const bilinen = new Set<string>(OGELER.map((o) => o.id));
    const sira = (Array.isArray(j.sira) ? j.sira : []).filter((x): x is UstCubukOgesiKimligi => bilinen.has(x));
    for (const o of OGELER) if (!sira.includes(o.id)) sira.push(o.id);
    const cubukta = (Array.isArray(j.cubukta) ? j.cubukta : VARSAYILAN_CUBUKTA).filter((x): x is UstCubukOgesiKimligi => bilinen.has(x));
    return { sira, cubukta };
  } catch {
    return VARSAYILAN;
  }
}

export function UstCubukSagTaraf({
  geriAl,
  yenile,
  bildirim,
  yildiz,
  oneri,
  gorunum,
  empati,
  cikis,
}: {
  geriAl: ReactNode;
  yenile: ReactNode;
  bildirim: ReactNode;
  yildiz: ReactNode;
  oneri: ReactNode;
  gorunum: ReactNode;
  empati: ReactNode;
  cikis: ReactNode;
}) {
  const ham = useSyncExternalStore(abone, oku, () => null);
  const tercih = useMemo(() => coz(ham), [ham]);
  const [acik, setAcik] = useState(false);
  const [surukle, setSurukle] = useState<UstCubukOgesiKimligi | null>(null);
  const kap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!acik) return;
    const disTikla = (e: PointerEvent) => {
      if (!kap.current?.contains(e.target as Node)) setAcik(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAcik(false);
    };
    document.addEventListener("pointerdown", disTikla);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", disTikla);
      document.removeEventListener("keydown", esc);
    };
  }, [acik]);

  function dugum(id: UstCubukOgesiKimligi): ReactNode {
    switch (id) {
      case "geri":
      case "ileri":
      case "gecmis":
        return geriAl;
      case "yenile":
        return yenile;
      case "bildirim":
        return bildirim;
      case "yildiz":
        return yildiz;
      case "oneri":
        return oneri;
      case "gorunum":
        return gorunum;
      case "empati":
        return empati;
    }
  }
  const parcaOf = (id: UstCubukOgesiKimligi) => OGELER.find((o) => o.id === id)?.parca ?? null;

  function anahtarla(id: UstCubukOgesiKimligi) {
    const cubukta = tercih.cubukta.includes(id) ? tercih.cubukta.filter((x) => x !== id) : [...tercih.cubukta, id];
    yaz({ ...tercih, cubukta });
  }
  function tasi(id: UstCubukOgesiKimligi, hedef: UstCubukOgesiKimligi) {
    if (id === hedef) return;
    const sira = tercih.sira.filter((x) => x !== id);
    sira.splice(sira.indexOf(hedef), 0, id);
    yaz({ ...tercih, sira });
  }
  function adimla(id: UstCubukOgesiKimligi, yon: -1 | 1) {
    const i = tercih.sira.indexOf(id);
    const j = i + yon;
    if (j < 0 || j >= tercih.sira.length) return;
    const sira = [...tercih.sira];
    [sira[i], sira[j]] = [sira[j], sira[i]];
    yaz({ ...tercih, sira });
  }
  function tus(e: ReactKeyboardEvent, id: UstCubukOgesiKimligi) {
    if (e.key === "ArrowUp") { e.preventDefault(); adimla(id, -1); }
    if (e.key === "ArrowDown") { e.preventDefault(); adimla(id, 1); }
  }

  const cubuktakiler = tercih.sira.filter((id) => tercih.cubukta.includes(id));
  const ozellestirilmis = ham !== null;

  return (
    <div ref={kap} className="relative flex items-center gap-1.5 md:gap-2">
      {cubuktakiler.map((id) => (
        <ParcaBaglami key={id} parca={parcaOf(id)}>
          {dugum(id)}
        </ParcaBaglami>
      ))}
      <button
        type="button"
        onClick={() => setAcik((a) => !a)}
        aria-label="Üst çubuk ayarları"
        aria-expanded={acik}
        title="Üst çubuk ayarları"
        className="glass inline-flex h-8 w-8 items-center justify-center rounded-full text-white/85 outline-none transition-colors hover:bg-white/10 md:h-9 md:w-9"
      >
        <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
      </button>

      {/* Cekmece kapaliyken de render edilir (gizli): icindeki Oneri/Gorunum gibi parcalar acik pencerelerini kaybetmesin. */}
      <div
        role="dialog"
        aria-label="Üst çubuk ayarları"
        className={`${acik ? "flex" : "hidden"} fixed bottom-3 right-3 top-16 z-[80] w-[min(21rem,calc(100vw-1.5rem))] flex-col rounded-2xl border border-white/15 bg-[var(--background-2)] p-3 text-sm text-white shadow-2xl md:top-20`}
      >
        <div className="mb-1 flex items-center justify-between px-1">
          <p className="font-semibold">Üst çubuk ayarları</p>
          <button type="button" onClick={() => setAcik(false)} aria-label="Kapat" className="px-1.5 text-white/50 hover:text-white">✕</button>
        </div>
        <p className="mb-2 px-1 text-xs text-white/50">Anahtarı açtığınız düğme üst çubukta kalır. Satırları ⠿ ile sürükleyerek sıralayın (klavyede ⠿ üzerinde ↑ ↓).</p>
        <ul className="min-h-0 flex-1 space-y-0.5 overflow-y-auto">
          {tercih.sira.map((id) => {
            const o = OGELER.find((x) => x.id === id)!;
            const cubukta = tercih.cubukta.includes(id);
            return (
              <li
                key={id}
                onDragOver={(e: DragEvent) => { if (surukle) e.preventDefault(); }}
                onDrop={() => { if (surukle) tasi(surukle, id); setSurukle(null); }}
                className={`flex items-center gap-2 rounded-lg px-1 py-1 hover:bg-white/5 has-[[data-kontrol]:empty]:hidden ${surukle === id ? "opacity-40" : ""}`}
              >
                <button
                  type="button"
                  draggable
                  onDragStart={() => setSurukle(id)}
                  onDragEnd={() => setSurukle(null)}
                  onKeyDown={(e) => tus(e, id)}
                  aria-label={`${o.ad} satırını taşı`}
                  title="Sürükleyip sırala"
                  className="cursor-grab touch-none px-1 text-white/40 hover:text-white"
                >
                  ⠿
                </button>
                <div data-kontrol className={o.kendiEtiketi ? "min-w-0 flex-1" : "shrink-0"}>
                  <ParcaBaglami parca={o.parca ?? null} cekmece>
                    {dugum(id)}
                  </ParcaBaglami>
                </div>
                {!o.kendiEtiketi && <span className="min-w-0 flex-1 truncate">{o.ad}</span>}
                <button
                  type="button"
                  role="switch"
                  aria-checked={cubukta}
                  aria-label={`${o.ad}: çubukta göster`}
                  onClick={() => anahtarla(id)}
                  className="flex shrink-0 items-center gap-1.5 text-[11px] text-white/60"
                >
                  <span className="hidden sm:inline">Çubukta</span>
                  <span className={`relative inline-block h-4 w-7 rounded-full transition-colors ${cubukta ? "bg-[var(--accent)]" : "bg-white/20"}`}>
                    <span className={`absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ${cubukta ? "left-[14px]" : "left-0.5"}`} />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
          <button type="button" disabled={!ozellestirilmis} onClick={() => yaz(null)} className="rounded-lg px-2 py-1 text-xs text-white/70 hover:bg-white/10 disabled:opacity-30">
            Varsayılana dön
          </button>
          {cikis}
        </div>
      </div>
    </div>
  );
}

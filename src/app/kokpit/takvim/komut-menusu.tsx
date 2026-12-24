"use client";

import { useEffect, useMemo, useRef, useState } from "react";

// Komut menüsü (Notion Takvim gibi): Ctrl/⌘+K ya da "İşlemler" düğmesi. Yazarak işlem veya kayıt bulunur.
// Yalnız gezinti/kısayol; hiçbir kaydı kendiliğinden değiştirmez (silme gibi işlem içermez).
export type Komut = { id: string; ad: string; ipucu?: string; calistir: () => void };

export function KomutMenusu({ komutlar, kayitlar }: { komutlar: Komut[]; kayitlar: Komut[] }) {
  const [acik, setAcik] = useState(false);
  const [metin, setMetin] = useState("");
  const [secili, setSecili] = useState(0);
  const girdi = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function tus(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setAcik((a) => !a);
        setMetin("");
        setSecili(0);
      } else if (e.key === "Escape") setAcik(false);
    }
    window.addEventListener("keydown", tus);
    return () => window.removeEventListener("keydown", tus);
  }, []);
  useEffect(() => {
    if (acik) girdi.current?.focus();
  }, [acik]);

  const liste = useMemo(() => {
    const q = metin.trim().toLocaleLowerCase("tr");
    const uyan = (k: Komut) => !q || k.ad.toLocaleLowerCase("tr").includes(q);
    const islemler = komutlar.filter(uyan);
    const kayit = q ? kayitlar.filter(uyan).slice(0, 8) : [];
    return [...islemler, ...kayit];
  }, [metin, komutlar, kayitlar]);

  function calistir(k: Komut | undefined) {
    if (!k) return;
    setAcik(false);
    k.calistir();
  }

  return (
    <>
      <button type="button" onClick={() => { setAcik(true); setMetin(""); setSecili(0); }} className="shrink-0 rounded-lg bg-white/[0.08] px-3 text-sm text-white/80 hover:bg-white/15 max-md:h-12">
        İşlemler <span className="max-md:hidden text-white/40">Ctrl+K</span>
      </button>
      {acik && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-4 pt-[12vh]" onClick={() => setAcik(false)}>
          <div className="w-full max-w-lg rounded-2xl bg-[#26282c] p-3 shadow-2xl" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Komut menüsü">
            <input
              ref={girdi}
              value={metin}
              onChange={(e) => { setMetin(e.target.value); setSecili(0); }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") { e.preventDefault(); setSecili((s) => Math.min(s + 1, liste.length - 1)); }
                else if (e.key === "ArrowUp") { e.preventDefault(); setSecili((s) => Math.max(s - 1, 0)); }
                else if (e.key === "Enter") { e.preventDefault(); calistir(liste[secili]); }
              }}
              placeholder="Ne yapmak istiyorsunuz? (örn. bugün, yeni, liste, bir kayıt adı)"
              className="mb-2 h-12 w-full rounded-lg border border-white/15 bg-white/[0.06] px-3 text-base text-white outline-none focus:border-[var(--accent)]"
            />
            <ul className="max-h-[50vh] overflow-y-auto">
              {liste.length === 0 && <li className="px-3 py-4 text-sm text-white/50">Eşleşen işlem veya kayıt yok.</li>}
              {liste.map((k, i) => (
                <li key={k.id}>
                  <button type="button" onClick={() => calistir(k)} onMouseEnter={() => setSecili(i)} className={`flex min-h-11 w-full items-center justify-between gap-3 rounded-lg px-3 text-left text-base text-white ${i === secili ? "bg-white/[0.12]" : ""}`}>
                    <span className="truncate">{k.ad}</span>
                    {k.ipucu && <span className="shrink-0 text-xs text-white/45">{k.ipucu}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}

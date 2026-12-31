"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Kisi = { id: string; ad: string };

// Ustteki kisi secici: tek satir, dokununca alfabetik kisi listesi acilir.
// Yan yana isim sekmesi yoktur; yonetici listede olmayan kisiyi de buradan acar.
export function KisiSekmeleri({ kisiler, acikId, digerleri }: { kisiler: Kisi[]; acikId: string; digerleri: Kisi[] }) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const kutu = useRef<HTMLDivElement>(null);
  const tumu = [...kisiler, ...digerleri].sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
  const secili = tumu.find((k) => k.id === acikId) ?? kisiler[0];

  useEffect(() => {
    if (!acik) return;
    const dis = (e: MouseEvent) => { if (!kutu.current?.contains(e.target as Node)) setAcik(false); };
    document.addEventListener("mousedown", dis);
    return () => document.removeEventListener("mousedown", dis);
  }, [acik]);

  if (tumu.length <= 1) {
    return <p className="px-1 pt-1 text-sm font-semibold text-white">{secili?.ad}</p>;
  }

  return (
    <div ref={kutu} className="relative px-1 pt-1">
      <button
        type="button"
        onClick={() => setAcik(!acik)}
        aria-haspopup="listbox"
        aria-expanded={acik}
        className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-left text-sm font-semibold text-white"
      >
        <span className="truncate">{secili?.ad}</span>
        <span aria-hidden className="text-white/60">{acik ? "▴" : "▾"}</span>
      </button>
      {acik && (
        <ul role="listbox" aria-label="Kişi seçin" className="absolute left-1 right-1 z-40 mt-1 max-h-72 overflow-y-auto rounded-xl border border-white/15 bg-slate-900 p-1 shadow-2xl">
          {tumu.map((k) => {
            const on = k.id === acikId;
            return (
              <li key={k.id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={on}
                  onClick={() => { setAcik(false); router.push(`/kokpit/masraf-foyu?kisi=${k.id}`); }}
                  className={`w-full rounded-lg px-3 py-2.5 text-left text-sm ${on ? "bg-white/10 font-semibold text-white" : "text-white/70 hover:bg-white/5 hover:text-white"}`}
                >
                  {k.ad}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

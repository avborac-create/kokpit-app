"use client";

import { useState, type ReactNode } from "react";

// Telefonda uyari kutulari tek satirlik basliga iner (dokununca acilir), boylece gorev listesi yukarida kalir.
// Genis ekranda icerik her zaman aciktir. Baslikta sayi hep gorunur; uyari gozden kacmaz.
export function TelefondaKatla({ baslik, children }: { baslik: ReactNode; children: ReactNode }) {
  const [acik, setAcik] = useState(false);
  return (
    <>
      <button type="button" aria-expanded={acik} onClick={() => setAcik((v) => !v)} className="flex min-h-11 w-full items-center gap-2 text-left md:pointer-events-none md:min-h-0" >
        <span className="flex min-w-0 flex-1 items-center gap-2">{baslik}</span>
        <span aria-hidden="true" className="text-white/50 md:hidden">{acik ? "▾" : "▸"}</span>
      </button>
      <div className={acik ? "" : "max-md:hidden"}>{children}</div>
    </>
  );
}

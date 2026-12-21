"use client";

import { useLayoutEffect, useRef } from "react";

// Cantam grubu: basliga dokununca katlanir/acilir. Secim bu cihazda hatirlanir; varsayilan aciktir.
export function KatlanabilirGrup({ anahtar, baslik, adet, children }: { anahtar: string; baslik: string; adet: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const depoAnahtari = `canta-kapali:${anahtar}`;

  useLayoutEffect(() => {
    try {
      if (ref.current && localStorage.getItem(depoAnahtari) === "1") ref.current.open = false;
    } catch {
      // depolama kapaliysa grup acik kalir
    }
  }, [depoAnahtari]);

  return (
    <details
      ref={ref}
      open
      className="group mb-4"
      onToggle={(e) => {
        try {
          if (e.currentTarget.open) localStorage.removeItem(depoAnahtari);
          else localStorage.setItem(depoAnahtari, "1");
        } catch {
          // hatirlanamazsa katlama yine calisir
        }
      }}
    >
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm text-white/55 active:bg-white/[0.05] [&::-webkit-details-marker]:hidden">
        <h2>
          {baslik}
          {adet > 0 && <span className="ml-2 text-white/40">{adet}</span>}
        </h2>
        <span aria-hidden="true" className="px-3 text-lg transition-transform group-open:rotate-90">›</span>
      </summary>
      {children}
    </details>
  );
}

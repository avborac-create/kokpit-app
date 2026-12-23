"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// Sürükle-bırak sıralama. HTML5 "draggable" telefonda (iOS) güvenilir çalışmadığı için
// pointer olayları kullanılır; yalnız ⠿ tutamacı sürükler, listenin kalanı normal kayar.
// Klavyede tutamaç seçiliyken yukarı/aşağı ok tuşları da taşır.
export function SurukleSirala({
  ogeler,
  onSirala,
  className,
  satirSinifi = "",
}: {
  ogeler: { anahtar: string; ad: string; icerik: ReactNode }[];
  onSirala: (anahtarlar: string[]) => void;
  className?: string;
  satirSinifi?: string;
}) {
  const liste = useRef<HTMLUListElement>(null);
  const birak = useRef<() => void>(() => {});
  const [suruklenen, setSuruklenen] = useState<string | null>(null);

  useEffect(() => () => birak.current(), []);

  const satirlar = () => Array.from(liste.current?.children ?? []) as HTMLElement[];

  function tasi(anahtar: string, hedef: number) {
    const simdiki = satirlar().map((s) => s.dataset.anahtar!);
    const yeni = simdiki.filter((a) => a !== anahtar);
    yeni.splice(Math.max(0, hedef), 0, anahtar);
    if (yeni.join() !== simdiki.join()) onSirala(yeni);
  }

  function basla(anahtar: string) {
    birak.current();
    setSuruklenen(anahtar);
    function hareket(e: PointerEvent) {
      // Uzun listede kenara yaklaşınca pencere kendiliğinden kayar.
      const kutu = liste.current?.closest<HTMLElement>("[data-kaydirma]");
      if (kutu) {
        const r = kutu.getBoundingClientRect();
        if (e.clientY < r.top + 48) kutu.scrollTop -= 12;
        else if (e.clientY > r.bottom - 48) kutu.scrollTop += 12;
      }
      const hedef = satirlar().filter((s) => {
        const r = s.getBoundingClientRect();
        return s.dataset.anahtar !== anahtar && r.top + r.height / 2 < e.clientY;
      }).length;
      tasi(anahtar, hedef);
    }
    function bitir() {
      window.removeEventListener("pointermove", hareket);
      window.removeEventListener("pointerup", bitir);
      window.removeEventListener("pointercancel", bitir);
      setSuruklenen(null);
    }
    window.addEventListener("pointermove", hareket);
    window.addEventListener("pointerup", bitir);
    window.addEventListener("pointercancel", bitir);
    birak.current = bitir;
  }

  return (
    <ul ref={liste} className={className}>
      {ogeler.map((o, sira) => (
        <li key={o.anahtar} data-anahtar={o.anahtar} className={`flex items-center gap-2 ${satirSinifi} ${suruklenen === o.anahtar ? "bg-white/[0.08]" : ""}`}>
          <div className="min-w-0 flex-1">{o.icerik}</div>
          <button
            type="button"
            aria-label={`${o.ad}: sürükleyerek sırala`}
            onPointerDown={(e) => {
              e.preventDefault();
              basla(o.anahtar);
            }}
            onKeyDown={(e) => {
              if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
              e.preventDefault();
              tasi(o.anahtar, sira + (e.key === "ArrowUp" ? -1 : 1));
            }}
            className="flex h-11 w-11 shrink-0 cursor-grab touch-none select-none items-center justify-center text-lg text-white/45 active:cursor-grabbing"
          >
            ⠿
          </button>
        </li>
      ))}
    </ul>
  );
}

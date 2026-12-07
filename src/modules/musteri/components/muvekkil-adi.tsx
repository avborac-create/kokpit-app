"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { kimlikNoAdi } from "@/core/metin/kimlik-no";

// Dosya kartinda muvekkil adi: sag tik menusu ve adin yanindaki kucuk dugme ile kimlik no kopyalanir.
export function MuvekkilAdi({ id, ad, kimlikNo, tuzel = false }: { id: string | null; ad: string; kimlikNo: string | null; tuzel?: boolean }) {
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const [kopyalandi, setKopyalandi] = useState(false);
  const kisaAd = tuzel ? "VKN" : "TCKN";

  useEffect(() => {
    if (!menu) return;
    const kapat = () => setMenu(null);
    const tus = (e: KeyboardEvent) => e.key === "Escape" && kapat();
    window.addEventListener("click", kapat);
    window.addEventListener("scroll", kapat, true);
    window.addEventListener("keydown", tus);
    return () => {
      window.removeEventListener("click", kapat);
      window.removeEventListener("scroll", kapat, true);
      window.removeEventListener("keydown", tus);
    };
  }, [menu]);

  async function kopyala(metin: string) {
    await navigator.clipboard.writeText(metin);
    setKopyalandi(true);
    setTimeout(() => setKopyalandi(false), 1500);
  }

  const secenek = "block w-full px-3.5 py-2 text-left text-sm text-white hover:bg-white/10";
  return (
    <span
      onContextMenu={(e) => {
        e.preventDefault();
        setMenu({ x: Math.min(e.clientX, window.innerWidth - 230), y: Math.min(e.clientY, window.innerHeight - 140) });
      }}
    >
      {id ? (
        <Link href={`/kokpit/musteriler/${id}`} className="hover:text-[#6db8ff] hover:underline">{ad}</Link>
      ) : (
        ad
      )}
      {kimlikNo ? (
        <button type="button" onClick={() => kopyala(kimlikNo)} title={`${kimlikNoAdi(tuzel)} kopyala`} className="ml-1.5 rounded-md bg-white/[0.08] px-1.5 align-middle text-[10px] font-semibold text-white/70 hover:bg-white/15 hover:text-white">
          {kopyalandi ? "Kopyalandı ✓" : `${kisaAd} ⧉`}
        </button>
      ) : id ? (
        <Link href={`/kokpit/musteriler/${id}`} className="ml-1.5 align-middle text-[10px] font-semibold text-[#f5c451] hover:underline">{kisaAd} ekle</Link>
      ) : null}
      {menu &&
        createPortal(
          <div role="menu" style={{ left: menu.x, top: menu.y }} className="glass fixed z-[80] w-56 overflow-hidden rounded-xl border border-white/15 py-1 shadow-2xl">
            {kimlikNo ? (
              <button type="button" role="menuitem" className={secenek} onClick={() => kopyala(kimlikNo)}>{kisaAd} kopyala</button>
            ) : (
              <p className="px-3.5 py-2 text-sm text-white/50">{kisaAd} girilmemiş</p>
            )}
            <button type="button" role="menuitem" className={secenek} onClick={() => kopyala(ad)}>Adı kopyala</button>
            {id && <Link role="menuitem" href={`/kokpit/musteriler/${id}`} className={secenek}>Müvekkil kartını aç</Link>}
          </div>,
          document.body,
        )}
    </span>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

export const GIRDI = "rounded-lg border border-white/15 bg-white/5 px-2 py-1.5 text-base sm:text-sm text-white placeholder:text-white/30 focus:border-white/40 focus:outline-none";
export const DUGME = "rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-sm text-white hover:bg-white/15 disabled:opacity-40";
export const DUGME_ANA = "rounded-lg border border-emerald-400/40 bg-emerald-500/25 px-3 py-1.5 text-sm font-medium text-emerald-100 hover:bg-emerald-500/35 disabled:opacity-40";

// Sunucu eylemini calistirir; hatayi gosterir, basariyla sayfayi yeniler.
export function useEylem() {
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const [hata, setHata] = useState("");
  function calistir(is: () => Promise<{ hata?: string }>, bitince?: () => void) {
    setHata("");
    basla(async () => {
      const s = await is();
      if (s.hata) setHata(s.hata);
      else {
        bitince?.();
        router.refresh();
      }
    });
  }
  return { bekliyor, hata, calistir, setHata };
}

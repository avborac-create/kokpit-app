"use client";

import { useEffect } from "react";

const TARIH_TURLERI = new Set(["date", "datetime-local", "month"]);

/**
 * Tarih alaninin HERHANGI bir yerine (yalniz sagdaki takvim simgesine degil)
 * tiklaninca takvim acilir. Belge duzeyinde tek dinleyici: <Girdi> kullanan
 * ve duz <input> yazan tum alanlari, sonradan acilan pencereler dahil kapsar.
 * Klavyeyle (Tab) gecip elle yazmak ve Esc ile takvimi kapatmak degismez.
 */
export function TarihAlaniTiklama() {
  useEffect(() => {
    function tiklandi(e: MouseEvent) {
      const alan = e.target;
      if (!(alan instanceof HTMLInputElement) || !TARIH_TURLERI.has(alan.type)) return;
      if (alan.disabled || alan.readOnly) return;
      try {
        alan.showPicker();
      } catch {
        // Tarayici desteklemiyorsa ya da izin vermiyorsa alan eskisi gibi calisir.
      }
    }
    document.addEventListener("click", tiklandi, true);
    return () => document.removeEventListener("click", tiklandi, true);
  }, []);

  return null;
}

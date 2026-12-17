"use client";

import { useEffect } from "react";

const TARIH_TURLERI = new Set(["date", "datetime-local", "month"]);

/** Sagdaki takvim simgesinin kapladigi yaklasik genislik (px). */
const SIMGE_GENISLIGI = 36;

function tarihAlaniMi(hedef: EventTarget | null): hedef is HTMLInputElement {
  return hedef instanceof HTMLInputElement && TARIH_TURLERI.has(hedef.type) && !hedef.disabled && !hedef.readOnly;
}

function takvimiAc(alan: HTMLInputElement) {
  try {
    alan.showPicker();
  } catch {
    // Tarayici desteklemiyorsa ya da izin vermiyorsa alan eskisi gibi calisir.
  }
}

/** Yerel saate gore bugunun degeri (alanin turune uygun bicimde). */
function bugununDegeri(tur: string): string {
  const s = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  const gun = `${s.getFullYear()}-${p(s.getMonth() + 1)}-${p(s.getDate())}`;
  if (tur === "month") return gun.slice(0, 7);
  if (tur === "datetime-local") return `${gun}T${p(s.getHours())}:${p(s.getMinutes())}`;
  return gun;
}

/**
 * Tarih alanlari icin ortak davranis (belge duzeyinde tek dinleyici; <Girdi> ve duz
 * <input> kullanan tum alanlari, sonradan acilan pencereler dahil kapsar):
 *  - Sagdaki takvim simgesine tiklaninca takvim acilir.
 *  - Alanin yazi/gun-ay-yil bolumlerine tiklaninca takvim ACILMAZ; imlec o bolume
 *    gelir ve klavyeyle dogrudan yazilir (ayracsiz "16122026" da olur, bolumler
 *    kendiliginden ilerler, Backspace siler). Takvim klavye girisini yutmaz.
 *  - Alan odaktayken B ya da T tusu "bugun"u yazar; Alt+Asagi takvimi acar.
 */
export function TarihAlaniTiklama() {
  useEffect(() => {
    function tiklandi(e: MouseEvent) {
      const alan = e.target;
      if (!tarihAlaniMi(alan)) return;
      const kutu = alan.getBoundingClientRect();
      if (e.clientX >= kutu.right - SIMGE_GENISLIGI) takvimiAc(alan);
    }

    function tusaBasildi(e: KeyboardEvent) {
      const alan = e.target;
      if (!tarihAlaniMi(alan)) return;
      if (e.altKey && e.key === "ArrowDown") {
        e.preventDefault();
        takvimiAc(alan);
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "b" || e.key === "B" || e.key === "t" || e.key === "T") {
        e.preventDefault();
        const ayarla = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
        ayarla?.call(alan, bugununDegeri(alan.type));
        alan.dispatchEvent(new Event("input", { bubbles: true }));
        alan.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }

    document.addEventListener("click", tiklandi, true);
    document.addEventListener("keydown", tusaBasildi, true);
    return () => {
      document.removeEventListener("click", tiklandi, true);
      document.removeEventListener("keydown", tusaBasildi, true);
    };
  }, []);

  return null;
}

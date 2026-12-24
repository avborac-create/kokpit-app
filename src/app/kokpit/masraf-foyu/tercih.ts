"use client";

import { useSyncExternalStore } from "react";

// Kullanici secimi bu cihazda saklanir (Gorevler ekranindaki gorunum secimiyle ayni usul).
const OLAY = "kokpit-foy-tercih";
const abone = (f: () => void) => {
  window.addEventListener("storage", f);
  window.addEventListener(OLAY, f);
  return () => {
    window.removeEventListener("storage", f);
    window.removeEventListener(OLAY, f);
  };
};

export function useTercih<T extends string>(anahtar: string, varsayilan: T, gecerli: readonly T[]): [T, (v: T) => void] {
  const ham = useSyncExternalStore(
    abone,
    () => {
      try {
        return localStorage.getItem(anahtar);
      } catch {
        return null;
      }
    },
    () => null,
  );
  const deger = gecerli.includes(ham as T) ? (ham as T) : varsayilan;
  const yaz = (v: T) => {
    try {
      localStorage.setItem(anahtar, v);
    } catch {
      // saklanamazsa varsayilan kullanilir
    }
    window.dispatchEvent(new Event(OLAY));
  };
  return [deger, yaz];
}

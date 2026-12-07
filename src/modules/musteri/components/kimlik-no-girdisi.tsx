"use client";

import { Girdi } from "@/core/ui/form";
import { kimlikNoHatasi } from "@/core/metin/kimlik-no";

// Musteri formundaki numara alani: yanlis rakam, form gonderilmeden tarayicida uyarilir.
export function KimlikNoGirdisi({ varsayilan, tuzelTipIdleri }: { varsayilan: string; tuzelTipIdleri: string[] }) {
  function denetle(g: HTMLInputElement) {
    const tip = g.form?.querySelector<HTMLSelectElement>('[name="tipId"]')?.value ?? "";
    g.setCustomValidity(kimlikNoHatasi(g.value.trim(), tuzelTipIdleri.includes(tip)) ?? "");
  }
  return (
    <Girdi
      id="kimlikNo"
      name="kimlikNo"
      inputMode="numeric"
      maxLength={11}
      defaultValue={varsayilan}
      onChange={(e) => denetle(e.currentTarget)}
      onBlur={(e) => denetle(e.currentTarget)}
    />
  );
}

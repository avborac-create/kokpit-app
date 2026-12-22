import type { CSSProperties } from "react";

// Aşama (durum çizgisi) renk paleti: koyu modda okunur tonlar. Renk yalnız görünümdür; dosya verisine dokunmaz.
export const ASAMA_RENKLERI = ["#5ec2ff", "#4ade80", "#ffd24a", "#ff9f43", "#ff7a70", "#c084fc", "#9aa1b0"] as const;

// Renk atanmış bir aşamanın noktası için stil. Renk yoksa null döner (mevcut varsayılan görünüm kullanılır).
export function asamaNoktaStili(renk: string | undefined, aktif: boolean, gecildi: boolean): CSSProperties | null {
  if (!renk || !/^#[0-9a-fA-F]{6}$/.test(renk)) return null;
  if (aktif) return { borderColor: renk, backgroundColor: renk, boxShadow: `0 0 0 4px ${renk}40` };
  if (gecildi) return { borderColor: renk, backgroundColor: renk };
  return { borderColor: `${renk}99`, backgroundColor: "#2f343c" };
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DosyalarIkonu, GorevlerIkonu, TakvimIkonu } from "./kenar-cubugu-ikonlari";

// Telefonda altta sabit sekme cubugu (Claude uygulamasindaki gibi): her sekme ayri bir is,
// ikincil her sey "Daha fazla" (= menu listesi) altinda. Yalniz arayuz; kayitli veriye dokunmaz.
// Yetkisiz kullanicinin goremedigi sekme sunucuda elenir (bkz. alt-sekmeler-verisi.tsx).
export type AltSekme = { anahtar: "canta" | "dosyalar" | "gorevler" | "takvim"; ad: string; yol: string };

function DahaFazlaIkonu({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={className} aria-hidden="true">
      <path d="M4.5 8.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3m5.5 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3m5.5 0a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3" />
    </svg>
  );
}

const IKON = { dosyalar: DosyalarIkonu, gorevler: GorevlerIkonu, takvim: TakvimIkonu } as const;

function hangiSekme(yol: string, sekmeler: AltSekme[]): string {
  if (yol === "/kokpit") return "daha";
  const kural: Record<string, string[]> = {
    dosyalar: ["/kokpit/dava-dosyalari", "/kokpit/cmk-dosyalari"],
    gorevler: ["/kokpit/isler"],
    takvim: ["/kokpit/takvim"],
    canta: ["/kokpit/canta"],
  };
  for (const s of sekmeler) if (kural[s.anahtar]?.some((o) => yol.startsWith(o))) return s.anahtar;
  return "daha";
}

export function AltSekmeler({ sekmeler }: { sekmeler: AltSekme[] }) {
  const yol = usePathname();
  const aktif = hangiSekme(yol, sekmeler);
  const oge = (anahtar: string, ad: string, href: string, ikon: React.ReactNode) => (
    <Link
      key={anahtar}
      href={href}
      aria-current={aktif === anahtar ? "page" : undefined}
      className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-[11px] leading-tight outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${aktif === anahtar ? "bg-white/[0.12] font-semibold text-white" : "text-white/60 active:bg-white/[0.06]"}`}
    >
      {ikon}
      <span className="text-center">{ad}</span>
    </Link>
  );
  return (
    <nav aria-label="Ana sekmeler" className="glass-strong fixed inset-x-0 bottom-0 z-40 flex gap-1 px-2 pb-[max(env(safe-area-inset-bottom,0px),0.5rem)] pt-2 md:hidden">
      {sekmeler.map((s) => {
        const Ikon = s.anahtar === "canta" ? null : IKON[s.anahtar];
        return oge(s.anahtar, s.ad, s.yol, Ikon ? <Ikon className="h-6 w-6" /> : null);
      })}
      {oge("daha", "Daha fazla", "/kokpit", <DahaFazlaIkonu className="h-6 w-6" />)}
    </nav>
  );
}

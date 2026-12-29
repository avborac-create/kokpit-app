"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnaSayfaIkonu, DosyalarIkonu, GorevlerIkonu, TakvimIkonu } from "./kenar-cubugu-ikonlari";

// Telefonda altta sabit sekme cubugu (Claude uygulamasindaki gibi): her sekme ayri bir is,
// ilk sekme Ana Sayfa (= menu listesi; ikincil her sey burada). Yalniz arayuz; kayitli veriye dokunmaz.
// Yetkisiz kullanicinin goremedigi sekme sunucuda elenir (bkz. alt-sekmeler-verisi.tsx).
export type AltSekme = { anahtar: "canta" | "dosyalar" | "gorevler" | "takvim"; ad: string; yol: string; nokta?: boolean };

function CantaIkonu({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" className={className} aria-hidden="true">
      <path d="M7.5 3A1.5 1.5 0 0 0 6 4.5V6H5a2 2 0 0 0-2 2v2h5.5v-.5a.5.5 0 0 1 .5-.5h2a.5.5 0 0 1 .5.5v.5H17V8a2 2 0 0 0-2-2h-1V4.5A1.5 1.5 0 0 0 12.5 3zM13 6H7V4.5a.5.5 0 0 1 .5-.5h5a.5.5 0 0 1 .5.5zm4 5H11.5v.5a.5.5 0 0 1-.5.5H9a.5.5 0 0 1-.5-.5V11H3v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2z" />
    </svg>
  );
}

const IKON = { canta: CantaIkonu, dosyalar: DosyalarIkonu, gorevler: GorevlerIkonu, takvim: TakvimIkonu } as const;

function hangiSekme(yol: string, sekmeler: AltSekme[]): string {
  if (yol === "/kokpit") return "ana";
  const kural: Record<string, string[]> = {
    dosyalar: ["/kokpit/dava-dosyalari", "/kokpit/cmk-dosyalari"],
    gorevler: ["/kokpit/isler"],
    takvim: ["/kokpit/takvim", "/kokpit/durusma-listesi"],
    canta: ["/kokpit/canta"],
  };
  for (const s of sekmeler) if (kural[s.anahtar]?.some((o) => yol.startsWith(o))) return s.anahtar;
  return "ana";
}

export function AltSekmeler({ sekmeler }: { sekmeler: AltSekme[] }) {
  const yol = usePathname();
  const aktif = hangiSekme(yol, sekmeler);
  const oge = (anahtar: string, ad: string, href: string, ikon: React.ReactNode, nokta = false) => (
    <Link
      key={anahtar}
      href={href}
      aria-current={aktif === anahtar ? "page" : undefined}
      className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl px-0.5 text-[10px] leading-tight outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${aktif === anahtar ? "bg-white/[0.12] font-semibold text-white" : "text-white/60 active:bg-white/[0.06]"}`}
    >
      <span className="relative">
        {ikon}
        {nokta && <span aria-label="Bekleyen görev var" className="absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full bg-[#4a86e8]" />}
      </span>
      <span className="whitespace-nowrap text-center">{ad}</span>
    </Link>
  );
  return (
    <nav aria-label="Ana sekmeler" className="fixed inset-x-0 bottom-0 z-40 flex gap-1 border-t border-white/10 bg-[var(--yuzey)] px-4 pb-[max(env(safe-area-inset-bottom,0px),1.25rem)] pt-1.5 md:hidden">
      {oge("ana", "Ana Sayfa", "/kokpit", <AnaSayfaIkonu className="h-6 w-6" />)}
      {sekmeler.map((s) => {
        const Ikon = IKON[s.anahtar];
        return oge(s.anahtar, s.ad, s.yol, <Ikon className="h-6 w-6" />, s.nokta);
      })}
    </nav>
  );
}

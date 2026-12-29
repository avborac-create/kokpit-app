"use client";

import Link from "next/link";
import { Yazi, yaziAnahtari } from "@/core/yazi-duzenleme/yazi-baglami";
import { Fragment, useEffect, useRef, useState } from "react";

export type DosyaSekmesi = "genel" | "evrak" | "gorevler" | "tebligat" | "notlar" | "ekonomi" | "harcamalar" | "receteler" | "smm";

// Sayfanin ustunde sekme cubugu (BMW stili: keskin bloklar, aktif sekme dolgulu ve altinda kirmizi serit);
// sekmeler searchParams (?sekme=) ile calisir. Dort kisa baslik tek satira sigar, yana kayma olmaz.
// scroll={false}: sekme degisince sayfa basa atlamaz, bulundugunuz yerde kalir.
// Ara kararlar ve her turlu is "Dosya Görevleri" uzerinden takip edilir.
//
// dosyaId verilmezse (ör. Yeni Dosya olusturma ekrani - dosya henuz yok,
// baska bir sekmeye gidilecek bir yer yok) TUM sekmeler tiklanamaz olur.
// Sekme cubugu sayfa kaydirilinca da ustte sabit kalir (md ve uzeri); solunda hangi dosyada olundugu kisaca yazar.
// Sekmeler arasındaki ince dikey ayraç.
function Ayrac() {
  return <span aria-hidden className="my-1.5 w-px shrink-0 self-stretch bg-white/20" />;
}

export function DavaDosyasiSekmeleri({ dosyaId, aktif, kimlik, taraflar, eylemler }: { eylemler?: React.ReactNode;dosyaId?: string; aktif: DosyaSekmesi; kimlik?: string; taraflar?: string }) {
  const sekmeler: { anahtar: DosyaSekmesi; etiket: string }[] = [
    { anahtar: "genel", etiket: "Dosya Kapağı" },
    { anahtar: "evrak", etiket: "Evraklar" },
    { anahtar: "gorevler", etiket: "Görevler" },
    { anahtar: "tebligat", etiket: "Tebligatlar" },
    { anahtar: "notlar", etiket: "Notlar" },
    { anahtar: "receteler", etiket: "Reçeteler" },
    { anahtar: "smm", etiket: "SMM Hesapları" },
    { anahtar: "ekonomi", etiket: "Dosya Ekonomisi" },
    { anahtar: "harcamalar", etiket: "Harcamalar" },
  ];

  // Dosya kimligi (sagda) yalniz cubuk ustte sabitlenince gorunur; sayfa basindayken dosya basligi zaten ekranda.
  const [sabitlendi, setSabitlendi] = useState(false);
  const nobetci = useRef<HTMLDivElement>(null);
  const sekmeKutusu = useRef<HTMLDivElement>(null);
  const aktifSekme = useRef<HTMLDivElement>(null);
  // Dar ekranda sekmeler yana kayar; aktif sekme görünür alana gelsin.
  useEffect(() => {
    const k = sekmeKutusu.current;
    const a = aktifSekme.current;
    if (k && a) k.scrollLeft = a.offsetLeft - k.clientWidth / 2 + a.clientWidth / 2;
  }, [aktif]);
  useEffect(() => {
    const el = nobetci.current;
    if (!el) return;
    const gozlemci = new IntersectionObserver(([giris]) => setSabitlendi(!giris.isIntersecting), { threshold: 0 });
    gozlemci.observe(el);
    return () => gozlemci.disconnect();
  }, []);

  return (
    <>
    <div ref={nobetci} aria-hidden className="h-px w-full" />
    <div className="sticky top-0 z-30 -mx-3 mb-2 flex items-center gap-4 border-b md:flex-wrap md:gap-x-3 md:gap-y-1 border-white/[0.08] bg-[color-mix(in_srgb,var(--background-2)_95%,transparent)] px-3 py-1.5 backdrop-blur-md md:mx-0 md:rounded-xl md:border md:px-4">
    <div ref={sekmeKutusu} className="flex w-full min-w-0 gap-1 overflow-x-auto [scrollbar-width:none] md:w-auto md:shrink-0 md:gap-1.5 [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Dosya bölümleri">
      {sekmeler.map((sekme, sira) => {
        const aktifMi = sekme.anahtar === aktif;
        const siniflar = `shrink-0 whitespace-nowrap border-b-2 px-3 py-1.5 text-center text-sm font-medium md:px-1 ${
          aktifMi
            ? "border-[var(--link)] font-semibold text-white"
            : "border-transparent text-white/60 hover:text-white"
        }`;
        if (!dosyaId || aktifMi) {
          return (
            <Fragment key={sekme.anahtar}>
              {sira > 0 && <Ayrac />}
              <div role="tab" aria-selected={aktifMi} ref={aktifMi ? aktifSekme : undefined} className={siniflar}>
                <Yazi k={yaziAnahtari("sekme", sekme.etiket)} v={sekme.etiket} />
              </div>
            </Fragment>
          );
        }
        return (
          <Fragment key={sekme.anahtar}>
          {sira > 0 && <Ayrac />}
          <Link
            role="tab"
            aria-selected={false}
            scroll={false}
            href={sekme.anahtar === "genel" ? `/kokpit/dava-dosyalari/${dosyaId}` : `/kokpit/dava-dosyalari/${dosyaId}?sekme=${sekme.anahtar}`}
            className={siniflar}
          >
            <Yazi k={yaziAnahtari("sekme", sekme.etiket)} v={sekme.etiket} />
          </Link>
          </Fragment>
        );
      })}
    </div>
      <div className="ml-auto flex shrink-0 items-center gap-3">
        {kimlik && (
          <span
            className={`hidden min-w-0 max-w-[16rem] text-right leading-tight transition-opacity duration-150 2xl:block ${
              sabitlendi ? "opacity-100" : "pointer-events-none opacity-0"
            }`}
          >
            <span className="block truncate text-sm font-semibold text-white/80">{kimlik}</span>
            {taraflar && <span className="block truncate text-xs font-normal text-white/55">{taraflar}</span>}
          </span>
        )}
        {eylemler && <div className="hidden shrink-0 items-center gap-2 md:flex">{eylemler}</div>}
      </div>
    </div>
    </>
  );
}

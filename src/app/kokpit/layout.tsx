import { MetinDuzeniDinleyici } from "@/core/metin/metin-duzeni-dinleyici";
import { Suspense } from "react";
import { YaziDuzenlemeSaglayici } from "@/core/yazi-duzenleme/yazi-baglami";
import { KokpitKabuk } from "./kokpit-kabuk";
import { KenarCubuguVerisi, UstBilgiVerisi, EmpatiYapVerisi } from "./kokpit-kabuk-verisi";
import { AltSekmelerVerisi } from "./alt-sekmeler-verisi";
import { GunlukBasligi, GunlukCubugu } from "@/core/gunluk/gunluk-verisi";

// DIKKAT: bu layout artik BILEREK async DEGIL ve cookies()/DB okuyan hicbir
// seyi DOGRUDAN await ETMEZ - bkz. kokpit-kabuk-verisi.tsx basindaki not.
// Eskiden burada Promise.all ile kullanici/menu/cmk-ozet veriler
// bekleniyordu; bu, Next.js'in kendi dokumantasyonuna gore (layout.js
// "Interaction with loading.js") HER navigasyonu, o veriler gelene kadar
// TAMAMEN bloke ediyordu - loading.tsx'in vaat ettigi "aninda iskelet"
// hicbir zaman gorunmuyordu, kullanici tikladiginda ekran bir sure donuk
// kaliyordu (mobil/PWA'da hissedilir yavaslik). Simdi bu veriye bagli
// parcalar kendi kucuk <Suspense> sinirlarinda; {children} (asil sayfa)
// onlari beklemeden akar.
export default function KokpitLayout({ children }: { children: React.ReactNode }) {
  return (
    <YaziDuzenlemeSaglayici>
    <KokpitKabuk
      kenarCubugu={
        <Suspense fallback={<KenarCubuguIskeleti />}>
          <KenarCubuguVerisi />
        </Suspense>
      }
      geriAl={
        <Suspense fallback={null}>
          <GunlukBasligi />
        </Suspense>
      }
      empati={
        <Suspense fallback={null}>
          <EmpatiYapVerisi />
        </Suspense>
      }
      altSekmeler={
        <Suspense fallback={null}>
          <AltSekmelerVerisi />
        </Suspense>
      }
      ustBilgi={
        <Suspense fallback={<UstBilgiIskeleti />}>
          <UstBilgiVerisi />
        </Suspense>
      }
    >
      <MetinDuzeniDinleyici />
      <Suspense fallback={null}>
        <GunlukCubugu />
      </Suspense>
      {children}
    </KokpitKabuk>
    </YaziDuzenlemeSaglayici>
  );
}

function KenarCubuguIskeleti() {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-9 animate-pulse rounded-xl bg-white/[0.06]" />
      ))}
    </div>
  );
}

function UstBilgiIskeleti() {
  return <div className="hidden h-4 w-32 animate-pulse rounded bg-white/[0.06] md:block" />;
}

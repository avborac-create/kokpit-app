"use client";

import { useRef, useSyncExternalStore, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cikisYap } from "@/core/auth/actions";
import { Dugme } from "@/core/ui/button";
import { UstCubukYildizi } from "@/core/hizli-dosya/canta-deposu";
import { OneriButonu } from "@/core/oneri/oneri-butonu";
import { GeriButonu } from "@/core/ui/geri-butonu";
import { GorunumMenusu } from "@/core/gorunum/gorunum-menusu";
import { AsagiCekYenile } from "@/core/ui/asagi-cek-yenile";
import { YenileButonu } from "@/core/ui/yenile-butonu";
import { MarkaLogosu } from "@/core/ui/marka-logosu";
import { SutunBoyutlandirici } from "@/core/ui/sutun-boyutlandirici";

// Masaustunde sol menu daraltilabilir: daralinca yalniz renkli ikon seridi kalir.
// Tercih localStorage'da tutulur (useSyncExternalStore: SSR'da hep "genis").
const MENU_DAR_ANAHTARI = "kokpit-menu-dar";
const darDinleyicileri = new Set<() => void>();
function darOku(): boolean {
  try {
    return localStorage.getItem(MENU_DAR_ANAHTARI) === "1";
  } catch {
    return false;
  }
}
function darAbone(dinleyici: () => void) {
  darDinleyicileri.add(dinleyici);
  return () => darDinleyicileri.delete(dinleyici);
}
function darYaz(deger: boolean) {
  try {
    localStorage.setItem(MENU_DAR_ANAHTARI, deger ? "1" : "0");
  } catch {
    // localStorage erisilemez - sessizce yok say
  }
  darDinleyicileri.forEach((d) => d());
}

// Menu genisligi: kenar cizgisi surukleyerek ayarlanir (kisiye gore localStorage'da hatirlanir),
// cift tiklayinca varsayilana (240px) doner. Yalniz masaustu; dar (ikon seridi) modda gecersiz.
const MENU_GENISLIK_ANAHTARI = "kokpit-menu-genislik";
const MENU_VARSAYILAN_GENISLIK = 240;
const MENU_EN_AZ = 200;
const MENU_EN_COK = 420;
const genislikDinleyicileri = new Set<() => void>();
function genislikSinirla(deger: number) {
  return Math.min(MENU_EN_COK, Math.max(MENU_EN_AZ, Math.round(deger)));
}
function genislikOku(): number {
  try {
    const kayit = Number(localStorage.getItem(MENU_GENISLIK_ANAHTARI));
    return Number.isFinite(kayit) && kayit > 0 ? genislikSinirla(kayit) : MENU_VARSAYILAN_GENISLIK;
  } catch {
    return MENU_VARSAYILAN_GENISLIK;
  }
}
function genislikAbone(dinleyici: () => void) {
  genislikDinleyicileri.add(dinleyici);
  return () => genislikDinleyicileri.delete(dinleyici);
}
function genislikYaz(deger: number | null) {
  try {
    if (deger === null) localStorage.removeItem(MENU_GENISLIK_ANAHTARI);
    else localStorage.setItem(MENU_GENISLIK_ANAHTARI, String(genislikSinirla(deger)));
  } catch {
    // localStorage erisilemez - sessizce yok say
  }
  genislikDinleyicileri.forEach((d) => d());
}

// Apple'in kendi uygulamalarindaki (Ayarlar, Mail) master-detail deseni:
// telefon genisliginde (md altinda) tek seferde tek panel gorunur - modul
// listesi ya da secilen modulun icerigi, ikisi birden degil. md ve ustunde
// (tablet/masaustu) ikisi yan yana kalir. Hangi panelin gorunecegine mevcut
// rotaya bakarak (tam /kokpit mi, yoksa bir alt modul mu) karar verilir.
//
// kenarCubugu/ustBilgi artik ham veri (kullaniciAdSoyad/Rol/menuDuzeni/
// cmkDikkatSayisi) DEGIL, sunucuda ONCEDEN RENDER EDILMIS ReactNode olarak
// gelir - bkz. layout.tsx + kokpit-kabuk-verisi.tsx. Boylece bu veriyi
// cookies() ile okuyan (dolayisiyla "runtime veri" sayilan) kisim kendi
// <Suspense> sinirinda kalir, {children} (sayfa icerigi) onu beklemeden
// akar (bkz. Next.js "layout.js - Interaction with loading.js").
export function KokpitKabuk({
  children,
  kenarCubugu,
  ustBilgi,
  geriAl,
  altSekmeler,
}: {
  children: React.ReactNode;
  kenarCubugu: React.ReactNode;
  ustBilgi: React.ReactNode;
  geriAl?: React.ReactNode;
  // Yalniz telefonda gorunen alt sekme cubugu.
  altSekmeler?: React.ReactNode;
}) {
  const pathname = usePathname();
  const anaAlanRef = useRef<HTMLElement>(null);
  const modulSeciliMi = pathname !== "/kokpit";
  const dar = useSyncExternalStore(darAbone, darOku, () => false);
  const genislik = useSyncExternalStore(genislikAbone, genislikOku, () => MENU_VARSAYILAN_GENISLIK);

  function surukleBasla(olay: ReactPointerEvent<HTMLDivElement>) {
    if (olay.button !== 0) return;
    const baslangicX = olay.clientX;
    const baslangicGenislik = genislik;
    const hedef = olay.currentTarget;
    hedef.setPointerCapture(olay.pointerId);
    const tasi = (e: PointerEvent) => genislikYaz(baslangicGenislik + e.clientX - baslangicX);
    const bitir = () => {
      hedef.removeEventListener("pointermove", tasi);
      hedef.removeEventListener("pointerup", bitir);
      hedef.removeEventListener("pointercancel", bitir);
    };
    hedef.addEventListener("pointermove", tasi);
    hedef.addEventListener("pointerup", bitir);
    hedef.addEventListener("pointercancel", bitir);
  }

  return (
    <div className={`flex min-h-0 flex-1 ${modulSeciliMi ? "" : "max-md:flex-col max-md:overflow-y-auto"}`}>
      <aside
        data-dar={dar ? "true" : "false"}
        style={dar ? undefined : ({ "--menu-genislik": `${genislik}px` } as CSSProperties)}
        className={`sol-panel glass group/menu relative m-3 max-md:mb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] grow min-h-0 shrink-0 flex-col rounded-[20px] max-md:!rounded-none max-md:!border-0 max-md:!bg-transparent max-md:!shadow-none max-md:![backdrop-filter:none] md:mr-0 md:flex md:rounded-[10px] md:grow-0 ${
          dar ? "md:w-[76px]" : "md:w-[var(--menu-genislik,15rem)]"
        } ${modulSeciliMi ? "hidden" : "flex max-md:order-2 max-md:grow-0"}`}
      >
        <h1 className="px-3 pb-2 pt-4 text-3xl font-bold tracking-tight text-white md:hidden">Ana Sayfa</h1>
        <div className="sol-panel-ust flex shrink-0 items-center gap-3 px-5 pb-3 pt-5 max-md:hidden md:group-data-[dar=true]/menu:flex-col md:group-data-[dar=true]/menu:gap-2 md:group-data-[dar=true]/menu:px-2">
          <MarkaLogosu boyut={40} className="shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 md:group-data-[dar=true]/menu:hidden">
            <p className="text-base font-semibold tracking-tight text-white">KOKPİT</p>
          </div>
        </div>
        {kenarCubugu}
        <button
          type="button"
          onClick={() => darYaz(!dar)}
          aria-label={dar ? "Menüyü genişlet" : "Menüyü daralt"}
          title={dar ? "Menüyü genişlet" : "Menüyü daralt"}
          className="menu-daralt-dugme absolute bottom-[15px] right-3 z-10 hidden h-8 w-8 place-items-center rounded-lg text-white/50 hover:bg-white/10 hover:text-white md:grid md:group-data-[dar=true]/menu:bottom-16 md:group-data-[dar=true]/menu:left-1/2 md:group-data-[dar=true]/menu:right-auto md:group-data-[dar=true]/menu:-translate-x-1/2"
        >
          <svg viewBox="0 0 24 24" className={`h-4 w-4 transition-transform ${dar ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg>
        </button>
      </aside>
      {!dar && (
        <div className="relative hidden w-0 shrink-0 md:block">
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Menü genişliğini ayarla (çift tıklayınca varsayılana döner)"
            title="Sürükleyerek genişlet/daralt · çift tıkla: varsayılan"
            onPointerDown={surukleBasla}
            onDoubleClick={() => genislikYaz(null)}
            className="group/tutac absolute -left-1 top-3 bottom-3 z-20 w-3 cursor-col-resize touch-none select-none"
          >
            <div className="mx-auto h-full w-px bg-transparent transition-colors group-hover/tutac:bg-white/40 group-active/tutac:bg-[var(--link)]" />
          </div>
        </div>
      )}
      <div className={`min-h-0 min-w-0 flex-1 flex-col md:flex ${modulSeciliMi ? "flex" : "max-md:contents"}`}>
        <header className={`glass-strong z-[45] flex h-12 shrink-0 items-center justify-between max-md:!rounded-none max-md:!border-x-0 max-md:!border-t-0 px-3 md:m-3 md:h-auto md:rounded-[10px] md:px-6 md:py-3 ${modulSeciliMi ? "relative" : "relative max-md:sticky max-md:top-0 max-md:order-1 max-md:shrink-0"}`}>
          <div className="flex min-w-0 items-center gap-1.5 md:gap-3">
            <div className={modulSeciliMi ? "" : "max-md:hidden"}>
              <GeriButonu />
            </div>
            {ustBilgi}
          </div>
          <div className="flex items-center gap-1.5 md:gap-2">
            {geriAl}
            <span className="max-md:hidden">
              <YenileButonu />
            </span>
            <Link
              href="/kokpit/bildirimler"
              aria-label="Bildirimler"
              title="Bildirimler"
              className="glass inline-flex h-8 w-8 items-center justify-center rounded-full text-white/85 outline-none transition-colors hover:bg-white/10 md:h-9 md:w-9"
            >
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 1 1 12 0c0 6 2 7.5 2 7.5H4S6 15 6 9ZM10 20a2 2 0 0 0 4 0" /></svg>
            </Link>
            <UstCubukYildizi yol={pathname} />
            <OneriButonu />
            <GorunumMenusu />
            <form action={cikisYap} className="max-md:hidden">
              <Dugme type="submit" varyant="ikincil" aria-label="Çıkış Yap" title="Çıkış Yap" className="!h-8 !w-8 !p-0  md:!h-auto md:!w-auto md:!px-4 md:!py-2">
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] md:hidden" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11" /></svg>
                <span className="hidden md:inline">Çıkış Yap</span>
              </Dugme>
            </form>
          </div>
        </header>
        <main ref={anaAlanRef} className={`min-w-0 ${modulSeciliMi ? "" : "max-md:order-3 max-md:shrink-0 max-md:overflow-visible"} flex-1 overflow-y-auto overscroll-y-contain px-3 pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))] md:pl-3 md:pr-0 md:pb-6 md:[scrollbar-gutter:stable] md:[scrollbar-width:thin]`}>
          {children}
        </main>
        <OneriButonu yuzen />
        {altSekmeler}
        <AsagiCekYenile hedef={anaAlanRef} />
        <SutunBoyutlandirici />
      </div>
    </div>
  );
}

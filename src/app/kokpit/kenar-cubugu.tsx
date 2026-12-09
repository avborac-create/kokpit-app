"use client";

import { useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { BuroRolu, KullaniciRolu } from "@prisma/client";
import { MODUL_KAYIT_DEFTERI, type ModulTanimi } from "@/core/modul-kayit-defteri";
import {
  AnaSayfaIkonu,
  TakvimIkonu,
  GorevlerIkonu,
  MuvekkillerIkonu,
  DosyalarIkonu,
  YargiDosyalariIkonu,
  FinansIkonu,
  HizliGirisIkonu,
  AvukatIkonu,
  CezaDosyalariIkonu,
  OnerilerIkonu,
  PersonelIzinIkonu,
  GelistirmelerIkonu,
  AyarlarIkonu,
  OkKirilimIkonu,
} from "./kenar-cubugu-ikonlari";

// Son acilan modul: ana sayfaya (telefonda menu listesine) donuldugunde menude
// o modul isaretli kalir; kullanici nerede kaldigini hatirlar.
const SON_MODUL_ANAHTARI = "kokpit-son-modul";
function sonModulOku(): string | null {
  try {
    return localStorage.getItem(SON_MODUL_ANAHTARI);
  } catch {
    return null;
  }
}
function sonModulAbone() {
  return () => {};
}

// iOS Ayarlar uygulamasindaki bilgi mimarisi: modul listesi gibi degil,
// gunluk is akisi gibi hissettiren, sabit/kisa gruplarla ayrilmis bir sol
// menu (bkz. ARCHITECTURE.md "Sol Menü Yeniden Tasarımı"). Bolum
// baslik/hiyerarsisi BILEREK sabit kodlanir - hangi sayfanin hangi
// isimle/rolle var oldugu MODUL_KAYIT_DEFTERI'nden (tek veri kaynagi)
// okunur, ama grupla(n)ma burada, sunum katmaninda kurulur.
export function KenarCubugu({
  kullaniciRol,
  buroRolu,
  ekIzinler = [],
  menuDuzeni,
  cmkDikkatSayisi = 0,
  isSayisi = 0,
  oneriSayisi = 0,
}: {
  kullaniciRol?: KullaniciRolu;
  buroRolu?: BuroRolu;
  // Yonetici disindaki kullaniciya ayrica acilan modul anahtarlari (Ayarlar > Kullanicilar > Menu izni).
  ekIzinler?: string[];
  menuDuzeni: { anahtar: string; gizliMi: boolean }[];
  // Ceza/CMK listesinde gercekten dikkat/islem gerektiren kayit sayisi
  // (yaklasan durusma + gecikmis sonraki kontrol) - bkz.
  // cmkOzetSayilariniHesapla. 0 ise rozet hic gosterilmez.
  cmkDikkatSayisi?: number;
  // Giris yapan kullaniciya atanmis, tamamlanmamis is sayisi.
  isSayisi?: number;
  oneriSayisi?: number;
}) {
  const yol = usePathname();
  const gizliSeti = new Set(menuDuzeni.filter((oge) => oge.gizliMi).map((oge) => oge.anahtar));
  const modulHaritasi = new Map(MODUL_KAYIT_DEFTERI.map((m) => [m.anahtar, m]));

  function gorunurMu(anahtar: string): boolean {
    const modul = modulHaritasi.get(anahtar);
    if (!modul) return false;
    if (gizliSeti.has(anahtar)) return false;
    if (modul.rolGorebilir && !(kullaniciRol && modul.rolGorebilir.includes(kullaniciRol)) && !ekIzinler.includes(anahtar)) return false;
    if (modul.buroRolGorebilir && !(buroRolu && modul.buroRolGorebilir.includes(buroRolu))) return false;
    return true;
  }

  const sonModul = useSyncExternalStore(sonModulAbone, sonModulOku, () => null);
  useEffect(() => {
    if (yol !== "/kokpit" && yol.startsWith("/kokpit/")) {
      try {
        localStorage.setItem(SON_MODUL_ANAHTARI, yol);
      } catch {
        // localStorage erisilemez - sessizce yok say
      }
    }
  }, [yol]);
  // Yalniz ana sayfadayken gecerli: son modulun yolu bu oge ile basliyorsa "son" sayilir.
  // Kullanici istegi: ana sayfada son acilan modul isaretli kalmaz (yalniz Ana Sayfa satiri secili).
  const sonVar = false as boolean;
  function sonMu(modulYol: string) {
    return sonVar && modulYol !== "/kokpit" && !!sonModul && (sonModul === modulYol || sonModul.startsWith(modulYol + "/"));
  }

  const anaSayfa = modulHaritasi.get("ana-sayfa")!;
  const ayarlar = gorunurMu("ayarlar") ? modulHaritasi.get("ayarlar") : undefined;
  const dosyaOgesiVar = gorunurMu("dava-dosyalari") || gorunurMu("cmk-dosyalari");
  const dosyaBolumuAktif = yol.startsWith("/kokpit/dava-dosyalari") || yol.startsWith("/kokpit/cmk-dosyalari");
  const modulGrubuVar = gorunurMu("musteriler") || dosyaOgesiVar || gorunurMu("finans") || gorunurMu("avukat");

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <nav className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-3">
        <Grup>
          <MenuBagi modul={anaSayfa} ikon={AnaSayfaIkonu} renk="#3b82f6" seciliMi={yol === "/kokpit"} telefondaSoluk />
          {gorunurMu("buro-takvimi") && (
            <MenuBagi modul={modulHaritasi.get("buro-takvimi")!} ikon={TakvimIkonu} renk="#f97316" seciliMi={yol.startsWith("/kokpit/takvim")} sonMu={sonMu(modulHaritasi.get("buro-takvimi")!.yol)} />
          )}
          {gorunurMu("isler") && (
            <MenuBagi modul={modulHaritasi.get("isler")!} ikon={GorevlerIkonu} renk="#14b8c4" seciliMi={yol.startsWith("/kokpit/isler")} sonMu={sonMu(modulHaritasi.get("isler")!.yol)} rozetSayisi={isSayisi} />
          )}
          {gorunurMu("personel-izin") && (
            <MenuBagi modul={modulHaritasi.get("personel-izin")!} ikon={PersonelIzinIkonu} renk="#d4a373" seciliMi={yol.startsWith("/kokpit/personel-izin")} sonMu={sonMu(modulHaritasi.get("personel-izin")!.yol)} />
          )}
          {gorunurMu("hizli-veri-girisi") && (
            <MenuBagi modul={modulHaritasi.get("hizli-veri-girisi")!} ikon={HizliGirisIkonu} renk="#10b981" seciliMi={yol.startsWith("/kokpit/hizli-veri-girisi")} sonMu={sonMu(modulHaritasi.get("hizli-veri-girisi")!.yol)} />
          )}
        </Grup>

        {modulGrubuVar && (
          <div className="flex flex-col gap-1.5">
            <BolumBasligi>Modüller</BolumBasligi>
            <Grup>
              {gorunurMu("musteriler") && (
                <MenuBagi modul={modulHaritasi.get("musteriler")!} ikon={MuvekkillerIkonu} renk="#8b6cf0" seciliMi={yol.startsWith("/kokpit/musteriler")} sonMu={sonMu(modulHaritasi.get("musteriler")!.yol)} />
              )}
              {dosyaOgesiVar && (
                <details key={String(dosyaBolumuAktif)} open={dosyaBolumuAktif} className="group/dosyalar">
                  <summary className={`${SATIR} h-11 cursor-pointer list-none px-3 text-[15px] text-white/85 hover:bg-white/[0.06] md:h-[38px] [&::-webkit-details-marker]:hidden`}>
                    <span aria-hidden="true" className="grid h-5 w-5 shrink-0 place-items-center" style={{ color: "#e8a33d" }}>
                      <DosyalarIkonu className="h-5 w-5" />
                    </span>
                    <span className="flex-1 truncate md:group-data-[dar=true]/menu:hidden">Dosyalar</span>
                    {cmkDikkatSayisi > 0 && <span className="h-2 w-2 rounded-full bg-[#e7222e] group-open/dosyalar:hidden md:group-data-[dar=true]/menu:hidden" />}
                    <OkKirilimIkonu className="h-3.5 w-3.5 shrink-0 text-white/30 transition-transform group-open/dosyalar:rotate-90 md:group-data-[dar=true]/menu:hidden" />
                  </summary>
                  {/* Alt menuler girintili: ust satirin simgesinden asagi inen ince kilavuz cizgi. Dar menude girinti yok. */}
                  <div className="relative mt-0.5 flex flex-col gap-0.5 before:absolute before:bottom-2 before:left-[22px] before:top-0.5 before:w-px before:bg-white/20 md:group-data-[dar=true]/menu:before:hidden">
                {gorunurMu("dava-dosyalari") && (
                  <MenuBagi alt modul={modulHaritasi.get("dava-dosyalari")!} ikon={YargiDosyalariIkonu} renk="#e8a33d" seciliMi={yol.startsWith("/kokpit/dava-dosyalari")} sonMu={sonMu(modulHaritasi.get("dava-dosyalari")!.yol)} />
                )}
                {gorunurMu("cmk-dosyalari") && (
                  <MenuBagi alt modul={modulHaritasi.get("cmk-dosyalari")!} ikon={CezaDosyalariIkonu} renk="#e5373d" seciliMi={yol.startsWith("/kokpit/cmk-dosyalari")} sonMu={sonMu(modulHaritasi.get("cmk-dosyalari")!.yol)} rozetSayisi={cmkDikkatSayisi} />
                )}
                  </div>
                </details>
              )}
              {gorunurMu("finans") && (
                <MenuBagi modul={modulHaritasi.get("finans")!} ikon={FinansIkonu} renk="#7fae2e" seciliMi={yol.startsWith("/kokpit/finans")} sonMu={sonMu(modulHaritasi.get("finans")!.yol)} />
              )}
              {gorunurMu("avukat") && (
                <MenuBagi modul={modulHaritasi.get("avukat")!} ikon={AvukatIkonu} renk="#4a6fd6" seciliMi={yol.startsWith("/kokpit/avukat") || yol.startsWith("/kokpit/haciz-artcilari")} sonMu={sonMu(modulHaritasi.get("avukat")!.yol)} />
              )}
            </Grup>
          </div>
        )}

        {gorunurMu("oneriler") && (
          <div className="flex flex-col gap-1.5">
            <BolumBasligi>Yönetim</BolumBasligi>
            <Grup>
              <MenuBagi modul={modulHaritasi.get("oneriler")!} ikon={OnerilerIkonu} renk="#d65db1" seciliMi={yol.startsWith("/kokpit/oneriler")} sonMu={sonMu(modulHaritasi.get("oneriler")!.yol)} rozetSayisi={oneriSayisi} />
              {gorunurMu("gelistirmeler") && (
                <MenuBagi modul={modulHaritasi.get("gelistirmeler")!} ikon={GelistirmelerIkonu} renk="#7c5cff" seciliMi={yol.startsWith("/kokpit/gelistirmeler")} sonMu={sonMu(modulHaritasi.get("gelistirmeler")!.yol)} />
              )}
            </Grup>
          </div>
        )}
      </nav>

      {ayarlar && (
        <div className="p-3 pt-0">
          <Grup>
            <MenuBagi modul={ayarlar} ikon={AyarlarIkonu} renk="#7a8597" seciliMi={yol.startsWith("/kokpit/ayarlar")} sonMu={sonMu(ayarlar.yol)} />
          </Grup>
        </div>
      )}
    </div>
  );
}

// Windows 11 tarzi duz satir: kutu ve ayirici yok; secili satirda hafif dolgu ve solda vurgu cubugu.
const SATIR =
  "relative flex items-center gap-3 rounded-md outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)] md:group-data-[dar=true]/menu:justify-center md:group-data-[dar=true]/menu:px-0";
const SECILI =
  "bg-white/[0.09] font-semibold text-white after:absolute after:left-0 after:top-1/2 after:h-4 after:w-[3px] after:-translate-y-1/2 after:rounded-full after:bg-[var(--link)]";
// Telefonda ana sayfa satiri isaretsiz gorunur (menu listesi ana sayfanin kendisidir).
const SECILI_YALNIZ_MASAUSTU =
  "text-white/85 md:bg-white/[0.09] md:font-semibold md:text-white md:after:absolute md:after:left-0 md:after:top-1/2 md:after:h-4 md:after:w-[3px] md:after:-translate-y-1/2 md:after:rounded-full md:after:bg-[var(--link)]";

function Grup({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-col gap-0.5">{children}</div>;
}

function BolumBasligi({ children }: { children: React.ReactNode }) {
  return <p className="px-3 text-xs font-semibold text-white/45 md:group-data-[dar=true]/menu:hidden">{children}</p>;
}

// Her modulun kendi renginde dolu simge + etiket + varsa sayi rozeti.
function MenuBagi({
  modul,
  ikon: Ikon,
  renk,
  seciliMi,
  sonMu = false,
  telefondaSoluk = false,
  rozetSayisi = 0,
  alt = false,
}: {
  modul: ModulTanimi;
  ikon: (props: { className?: string }) => React.ReactElement;
  renk: string;
  seciliMi: boolean;
  // Ana sayfadayken son acilan modul (telefonda menu isaretli kalir).
  sonMu?: boolean;
  // Telefonda ana sayfa satiri isaretsiz kalir (son modul isaretlidir).
  telefondaSoluk?: boolean;
  rozetSayisi?: number;
  // Katlanir bir basligin altindaki satir: girintili ve bir boy kucuk.
  alt?: boolean;
}) {
  const boy = alt ? "h-[17px] w-[17px]" : "h-5 w-5";
  const kutu = (
    <span aria-hidden="true" className={`relative grid shrink-0 place-items-center ${boy}`} style={{ color: renk }}>
      <Ikon className={boy} />
      {rozetSayisi > 0 && <span className="absolute -right-1 -top-1 hidden h-2.5 w-2.5 rounded-full bg-[#ff5f56] md:group-data-[dar=true]/menu:block" />}
    </span>
  );
  const olcu = alt ? "h-10 pl-9 pr-3 text-[14px] md:h-[34px]" : "h-11 px-3 text-[15px] md:h-[38px]";

  if (!modul.aktif) {
    return (
      <span className={`${SATIR} ${olcu} text-white/30`} title="Bu bölüm henüz geliştirilmedi">
        <span className="opacity-40">{kutu}</span>
        <span className="flex-1 truncate md:group-data-[dar=true]/menu:hidden">{modul.ad}</span>
        <span className="rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium md:group-data-[dar=true]/menu:hidden">Yakında</span>
      </span>
    );
  }

  const secili = seciliMi || sonMu;
  const seciliSinif = telefondaSoluk ? SECILI_YALNIZ_MASAUSTU : SECILI;
  return (
    <Link
      href={modul.yol}
      aria-current={seciliMi ? "page" : undefined}
      title={modul.ad}
      className={`${SATIR} ${olcu} ${secili ? seciliSinif : "text-white/85 hover:bg-white/[0.06]"}`}
    >
      {kutu}
      <span className="flex-1 truncate md:group-data-[dar=true]/menu:hidden">{modul.ad}</span>
      {rozetSayisi > 0 && (
        <span className="min-w-[1.375rem] rounded-full bg-[#e7222e] px-1.5 py-0.5 text-center text-xs font-bold leading-4 text-[#fff] md:group-data-[dar=true]/menu:hidden">{rozetSayisi}</span>
      )}
    </Link>
  );
}

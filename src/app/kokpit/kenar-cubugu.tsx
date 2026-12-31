"use client";

import { LISTE_SIMGESI } from "@/core/hizli-dosya/liste-simgesi";
import { CantaDeposuYazici } from "@/core/hizli-dosya/canta-deposu";
import { Fragment, useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cikisYap } from "@/core/auth/actions";
import type { BuroRolu, KullaniciRolu } from "@prisma/client";
import { cantaDegistir } from "@/core/hizli-dosya/actions";
import { Yazi, yaziAnahtari } from "@/core/yazi-duzenleme/yazi-baglami";
import { FINANS_MENUSU } from "@/core/finans-menusu";
import { MENU_OGE_ADLARI, klasorMu, menuDuzeniniUygula, type MenuDuzeni } from "@/core/menu/kisisel-duzen";
import { MenuDuzenleyici } from "./menu-duzenleyici";
import { MODUL_KAYIT_DEFTERI, type ModulTanimi } from "@/core/modul-kayit-defteri";
import {
  AnaSayfaIkonu,
  TakvimIkonu,
  DurusmaListesiIkonu,
  TakvimGrubuIkonu,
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
  MesajlarIkonu,
  GelistirmelerIkonu,
  AyarlarIkonu,
  OkKirilimIkonu,
  ReceteIkonu,
  SmmIkonu,
  OtopilotIkonu,
  MasrafFoyuIkonu,
  InfazHesaplamaIkonu,
  CizelgeIkonu,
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
  mesajSayisi = 0,
  hizliDosyalar = [],
  menuKisiselDuzeni,
  kisiselDuzenVar = false,
  varsayilanAtanmis = false,
}: {
  menuKisiselDuzeni: MenuDuzeni;
  kisiselDuzenVar?: boolean;
  varsayilanAtanmis?: boolean;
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
  // Bana yazilmis okunmamis direkt mesaj sayisi.
  mesajSayisi?: number;
  // Kisiye ozel yildizli dosyalar (Hizli Dosya).
  hizliDosyalar?: { id: string; no: string; ad: string; liste: "HIZLI" | "SIK" }[];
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
  const ekipBasligiVar = gorunurMu("personel-izin") || gorunurMu("avukat") || gorunurMu("mesajlar");
  const yolda = (...onekler: string[]) => onekler.some((onek) => yol.startsWith(onek));

  const [duzenleniyor, setDuzenleniyor] = useState(false);
  const ogeAktifMi = (id: string) => {
    switch (id) {
      case "ana-sayfa": return yol === "/kokpit";
      case "hizli-veri-girisi": return yolda("/kokpit/hizli-veri-girisi");
      case "takvim": return yolda("/kokpit/takvim", "/kokpit/durusma-listesi");
      case "isler": return yolda("/kokpit/isler");
      case "musteriler": return yolda("/kokpit/musteriler");
      case "dosyalar": return yolda("/kokpit/dava-dosyalari", "/kokpit/cmk-dosyalari");
      case "ekip": return yolda("/kokpit/personel-izin", "/kokpit/avukat", "/kokpit/haciz-artcilari", "/kokpit/mesajlar");
      case "finans": return yolda("/kokpit/finans");
      default: return yolda(`/kokpit/${id}`);
    }
  };
  const ogeVarMi = (id: string): boolean => {
    switch (id) {
      case "takvim": return gorunurMu("buro-takvimi");
      case "dosyalar": return dosyaOgesiVar;
      case "ekip": return ekipBasligiVar;
      default: return gorunurMu(id);
    }
  };
  const gorunurOgeler = new Set(Object.keys(MENU_OGE_ADLARI).filter(ogeVarMi));
  const duzen = menuDuzeniniUygula(menuKisiselDuzeni, gorunurOgeler);
  // Araclar klasoru ici: kutu icinde, ust duzey boyutta (eski "Araclar" gorunumu).
  function ogeCiz(id: string, klasorIcinde: boolean): React.ReactNode {
    if (!ogeVarMi(id)) return null;
    const m = (anahtar: string) => modulHaritasi.get(anahtar)!;
    switch (id) {
      case "ana-sayfa":
        return <MenuBagi modul={anaSayfa} ikon={AnaSayfaIkonu} renk="#3b82f6" seciliMi={yol === "/kokpit"} telefondaSoluk telefondaGizli />;
      case "hizli-veri-girisi":
        return <MenuBagi modul={m("hizli-veri-girisi")} ikon={HizliGirisIkonu} renk="#10b981" seciliMi={yolda("/kokpit/hizli-veri-girisi")} />;
      case "takvim":
        return (
          <AnaBaslik ad="Takvim" ikon={TakvimGrubuIkonu} renk="#c026d3" aktif={ogeAktifMi("takvim")}>
            <MenuBagi alt modul={m("buro-takvimi")} ikon={TakvimIkonu} renk="#f97316" seciliMi={yolda("/kokpit/takvim")} />
            <MenuBagi alt modul={{ anahtar: "buro-takvimi", ad: "Duruşma Listeleri", yol: "/kokpit/durusma-listesi", aktif: true }} ikon={DurusmaListesiIkonu} renk="#6366f1" seciliMi={yolda("/kokpit/durusma-listesi")} />
          </AnaBaslik>
        );
      case "isler":
        return <MenuBagi modul={m("isler")} ikon={GorevlerIkonu} renk="#14b8c4" seciliMi={yolda("/kokpit/isler")} rozetSayisi={isSayisi} notrRozet telefondaGizli />;
      case "musteriler":
        return <MenuBagi modul={m("musteriler")} ikon={MuvekkillerIkonu} renk="#8b6cf0" seciliMi={yolda("/kokpit/musteriler")} />;
      case "dosyalar":
        return (
          <AnaBaslik ad="Dosyalar" ikon={DosyalarIkonu} renk="#e8a33d" aktif={ogeAktifMi("dosyalar")} rozetSayisi={gorunurMu("cmk-dosyalari") ? cmkDikkatSayisi : 0}>
            {gorunurMu("dava-dosyalari") && <MenuBagi alt modul={m("dava-dosyalari")} ikon={YargiDosyalariIkonu} renk="#e8a33d" seciliMi={yolda("/kokpit/dava-dosyalari")} />}
            {gorunurMu("cmk-dosyalari") && <MenuBagi alt modul={m("cmk-dosyalari")} ikon={CezaDosyalariIkonu} renk="#e5373d" seciliMi={yolda("/kokpit/cmk-dosyalari")} rozetSayisi={cmkDikkatSayisi} />}
          </AnaBaslik>
        );
      case "ekip":
        return (
          <AnaBaslik ad="Ekip / Personel" ikon={PersonelIzinIkonu} renk="#d4a373" aktif={ogeAktifMi("ekip")} rozetSayisi={gorunurMu("mesajlar") ? mesajSayisi : 0}>
            {gorunurMu("mesajlar") && (
              <>
                <AltBaslik>Herkes</AltBaslik>
                <MenuBagi alt modul={m("mesajlar")} ikon={MesajlarIkonu} renk="#e0745a" seciliMi={yolda("/kokpit/mesajlar")} rozetSayisi={mesajSayisi} />
              </>
            )}
            {gorunurMu("personel-izin") && (
              <>
                {!gorunurMu("mesajlar") && <AltBaslik>Herkes</AltBaslik>}
                <MenuBagi alt modul={m("personel-izin")} ikon={PersonelIzinIkonu} renk="#d4a373" seciliMi={yolda("/kokpit/personel-izin")} />
              </>
            )}
            {gorunurMu("avukat") && (
              <>
                <AltBaslik>Avukat</AltBaslik>
                {AVUKAT_BAGLARI.map((bag) => (
                  <MenuBagi key={bag.yol} alt modul={{ anahtar: "avukat", ad: bag.ad, yol: bag.yol, aktif: true }} ikon={AvukatIkonu} renk="#4a6fd6" seciliMi={bag.tam ? yol === bag.yol : yolda(bag.yol, ...(bag.ekYollar ?? []))} />
                ))}
              </>
            )}
          </AnaBaslik>
        );
      case "finans":
        return (
          <AnaBaslik ad="Finans" ikon={FinansIkonu} renk="#7fae2e" aktif={ogeAktifMi("finans")}>
            {FINANS_MENUSU.filter((x) => x.aktif && (!x.yalnizYonetici || kullaniciRol === "YONETICI")).map((x) => (
              <MenuBagi key={x.yol} alt modul={{ anahtar: "finans", ad: x.ad, yol: x.yol, aktif: true }} ikon={FinansIkonu} renk="#7fae2e" seciliMi={yolda(x.yol)} />
            ))}
            <MenuBagi alt modul={{ anahtar: "finans", ad: "Tüm finans ekranları", yol: "/kokpit/finans", aktif: true }} ikon={FinansIkonu} renk="#7a8597" seciliMi={yol === "/kokpit/finans"} />
          </AnaBaslik>
        );
      case "receteler": return <MenuBagi modul={m(id)} ikon={ReceteIkonu} renk="#e0a93d" seciliMi={yolda("/kokpit/receteler")} />;
      case "cizelgeler": return <MenuBagi modul={m(id)} ikon={CizelgeIkonu} renk="#5fc98a" seciliMi={yolda("/kokpit/cizelgeler")} />;
      case "otopilot": return <MenuBagi modul={m(id)} ikon={OtopilotIkonu} renk="#3dc2b0" seciliMi={yolda("/kokpit/otopilot")} />;
      case "smm-hesapla": return <MenuBagi modul={m(id)} ikon={SmmIkonu} renk="#8f7ae0" seciliMi={yolda("/kokpit/smm-hesapla")} />;
      case "masraf-foyu": return <MenuBagi modul={m(id)} ikon={MasrafFoyuIkonu} renk="#e0734d" seciliMi={yolda("/kokpit/masraf-foyu")} />;
      case "infaz-hesaplama": return <MenuBagi modul={m(id)} ikon={InfazHesaplamaIkonu} renk="#6aa8ff" seciliMi={yolda("/kokpit/infaz-hesaplama")} />;
      default: return klasorIcinde ? null : null;
    }
  }

  if (duzenleniyor) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <MenuDuzenleyici
          baslangic={menuKisiselDuzeni}
          gorunur={gorunurOgeler}
          yonetici={kullaniciRol === "YONETICI"}
          kisiselDuzenVar={kisiselDuzenVar}
          varsayilanAtanmis={varsayilanAtanmis}
          kapat={() => setDuzenleniyor(false)}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <nav className="sol-panel-nav flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-3">
        {/* Kullanici istegi (21 Ara): Canta temel panellerden ayri, en ustte, ayracla. Telefonda alt sekmede (Cantam) oldugu icin gizli. */}
        {dosyaOgesiVar && (
          <div className="flex flex-col gap-3 max-md:hidden">
            <CantaDeposuYazici dosyalar={hizliDosyalar} />
            <AnaBaslik ad="Çanta" ikon={YildizIkonu} renk="#f5b942" aktif={hizliDosyalar.some((d) => yol.startsWith(`/kokpit/dava-dosyalari/${d.id}`))} varsayilanAcik>
              <CantaIcerigi dosyalar={hizliDosyalar} yol={yol} />
            </AnaBaslik>
            <div role="separator" className="mx-3 h-px bg-white/15" />
          </div>
        )}
        {/* Kullanici istegi (31 Ara): ana menu surukle-birak siralanir, kisisel klasorlere konur; yonetici varsayilan atar. */}
        <div className="flex flex-col gap-0.5">
          {duzen.ogeler.map((k) =>
            klasorMu(k) ? (
              <KlasorKutusu key={k.id} klasor={k} aktif={k.ogeler.some((o) => ogeAktifMi(o))}>
                <Grup>{k.ogeler.map((o) => <Fragment key={o}>{ogeCiz(o, true)}</Fragment>)}</Grup>
              </KlasorKutusu>
            ) : (
              <Fragment key={k}>{ogeCiz(k, false)}</Fragment>
            ),
          )}
        </div>

        {gorunurMu("oneriler") && (
          <div className="flex flex-col gap-1.5">
            <BolumBasligi>Yönetim</BolumBasligi>
            <Grup>
              <MenuBagi modul={modulHaritasi.get("oneriler")!} ikon={OnerilerIkonu} renk="#d65db1" seciliMi={yol.startsWith("/kokpit/oneriler")} sonMu={sonMu(modulHaritasi.get("oneriler")!.yol)} rozetSayisi={oneriSayisi} notrRozet />
              {gorunurMu("gelistirmeler") && (
                <MenuBagi modul={modulHaritasi.get("gelistirmeler")!} ikon={GelistirmelerIkonu} renk="#7c5cff" seciliMi={yol.startsWith("/kokpit/gelistirmeler")} sonMu={sonMu(modulHaritasi.get("gelistirmeler")!.yol)} />
              )}
            </Grup>
          </div>
        )}
        <button
          type="button"
          onClick={() => setDuzenleniyor(true)}
          className="mx-3 mt-1 flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-white/45 hover:bg-white/[0.06] hover:text-white/80 md:group-data-[dar=true]/menu:hidden"
        >
          <span aria-hidden="true">⠿</span>
          <span>Menüyü düzenle</span>
        </button>
      </nav>

      <div className={`sol-panel-nav p-3 pt-0 ${ayarlar ? "" : "md:hidden"}`}>
        {ayarlar && (
          <Grup>
            <MenuBagi modul={ayarlar} ikon={AyarlarIkonu} renk="#7a8597" seciliMi={yol.startsWith("/kokpit/ayarlar")} sonMu={sonMu(ayarlar.yol)} />
          </Grup>
        )}
        {/* Telefonda ust cubuktaki cikis dugmesi gizli; cikis burada. */}
        <form action={cikisYap} className="md:hidden">
          <button type="submit" className={`${SATIR} menu-satir mt-0.5 h-11 w-full px-3 text-left text-base text-white/85 active:bg-white/[0.06]`}>
            <span aria-hidden="true" className="grid h-5 w-5 shrink-0 place-items-center text-white/50">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11" /></svg>
            </span>
            <span className="flex-1">Çıkış Yap</span>
          </button>
        </form>
      </div>
    </div>
  );
}

// Kisisel / yonetici klasoru: Araclar'in eski gorunumu (kucuk baslik + hafif kutu). Etkin oge varsa acik gelir.
function KlasorKutusu({ klasor, aktif, children }: { klasor: { id: string; ad: string }; aktif: boolean; children: React.ReactNode }) {
  return (
    <details key={String(aktif)} open className="group/klasor mt-2">
      <summary className="flex cursor-pointer list-none items-center gap-1 px-3 py-1 text-xs font-semibold text-white/45 hover:text-white/70 md:group-data-[dar=true]/menu:hidden [&::-webkit-details-marker]:hidden">
        <OkKirilimIkonu className="h-3 w-3 shrink-0 transition-transform group-open/klasor:rotate-90" />
        <span className="flex-1 truncate">{klasor.ad}</span>
      </summary>
      <div className="mt-1 rounded-lg bg-white/[0.04] py-1.5">{children}</div>
    </details>
  );
}

function YildizIkonu({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8L12 2.5z" />
    </svg>
  );
}

// Canta: iki belirgin baslik - HIZLI DOSYA (gecici) ve SIK KULLANILAN (kalici); sekme yok.
function CantaIcerigi({ dosyalar, yol }: { dosyalar: { id: string; no: string; ad: string; liste: "HIZLI" | "SIK" }[]; yol: string }) {
  const bolumler: { k: "HIZLI" | "SIK"; ad: string }[] = [
    { k: "HIZLI", ad: "Hızlı Dosya" },
    { k: "SIK", ad: "Sık Kullanılan" },
  ];
  return (
    <>
      {bolumler.map(({ k, ad }) => {
        const liste = dosyalar.filter((d) => d.liste === k);
        return (
          <div key={k} className="md:group-data-[dar=true]/menu:hidden">
            <p className={`flex items-center gap-2 pl-9 pr-3 pt-2 text-xs font-bold uppercase tracking-wide ${LISTE_SIMGESI[k].renk}`}>
              <span aria-hidden="true">{LISTE_SIMGESI[k].simge}</span>
              <span className="flex-1">{ad}</span>
              <span className="rounded-full bg-white/10 px-1.5 text-[11px] font-semibold text-white/70">{liste.length}</span>
            </p>
            {liste.map((d) => (
              <HizliDosyaSatiri key={`${d.liste}-${d.id}`} dosya={d} seciliMi={yol === `/kokpit/dava-dosyalari/${d.id}` || yol.startsWith(`/kokpit/dava-dosyalari/${d.id}/`)} />
            ))}
          </div>
        );
      })}
    </>
  );
}

// Canta satiri: dosyayi acar; yanindaki yildiz listeden cikarir (dosya silinmez, tekrar yildizlanabilir).
function HizliDosyaSatiri({ dosya, seciliMi }: { dosya: { id: string; no: string; ad: string; liste: "HIZLI" | "SIK" }; seciliMi: boolean }) {
  return (
    <div className="group/hizli relative">
      <Link
        href={`/kokpit/dava-dosyalari/${dosya.id}`}
        aria-current={seciliMi ? "page" : undefined}
        title={`${dosya.no} · ${dosya.ad}`}
        className={`${SATIR} menu-satir min-h-11 py-1 pl-9 pr-9 text-sm md:min-h-[44px] ${seciliMi ? SECILI : "text-white/85 hover:bg-white/[0.06]"}`}
      >
        <span className="flex min-w-0 flex-1 flex-col leading-tight md:group-data-[dar=true]/menu:hidden">
          <span className="font-mono text-[11px] text-white/50">{dosya.no}</span>
          <span className="break-words font-semibold leading-snug">{dosya.ad}</span>
        </span>
      </Link>
      <button
        type="button"
        title="Çantamdan çıkar"
        aria-label={`${dosya.no} dosyasını Çantamdan çıkar`}
        onClick={() => void cantaDegistir(dosya.id, dosya.liste, false)}
        className={`absolute right-2 top-1/2 -translate-y-1/2 text-base leading-none ${LISTE_SIMGESI[dosya.liste].renk} hover:text-white md:group-data-[dar=true]/menu:hidden`}
      >
        {LISTE_SIMGESI[dosya.liste].simge}
      </button>
    </div>
  );
}

// Avukat sayfasindaki isler menude de dogrudan acilir; tumu "Avukat Sayfası"nda.
const AVUKAT_BAGLARI: { ad: string; yol: string; tam?: boolean; ekYollar?: string[] }[] = [
  { ad: "Avukat Sayfası", yol: "/kokpit/avukat", tam: true },
  { ad: "Haciz Artçıları", yol: "/kokpit/haciz-artcilari", ekYollar: ["/kokpit/avukat/haciz-masraf-ver"] },
  { ad: "Duruşma Dosyaları", yol: "/kokpit/avukat/durusma-dosyalari" },
  { ad: "Duruşma Artçıları", yol: "/kokpit/avukat/durusma-artcilari" },
  { ad: "Dilekçe Yönetimi", yol: "/kokpit/avukat/dilekce-yonetimi" },
];

// Katlanir ana baslik: icindeki sayfa acikken kendiliginden acik gelir.
// Kapaliyken icindeki bekleyen is sayisi basligin ustunde gorunur.
function AnaBaslik({
  ad,
  ikon: Ikon,
  renk,
  aktif,
  rozetSayisi = 0,
  varsayilanAcik = false,
  cizgisiz = false,
  children,
}: {
  ad: string;
  ikon: (props: { className?: string }) => React.ReactElement;
  renk: string;
  aktif: boolean;
  rozetSayisi?: number;
  varsayilanAcik?: boolean;
  cizgisiz?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details key={String(aktif)} open={aktif || varsayilanAcik} className="group/baslik">
      <summary title={ad} className={`${SATIR} menu-satir h-11 cursor-pointer list-none px-3 text-base text-white/85 hover:bg-white/[0.06] md:h-[38px] [&::-webkit-details-marker]:hidden`}>
        <span aria-hidden="true" className="menu-ikon relative grid h-5 w-5 shrink-0 place-items-center" style={{ color: renk }}>
          <Ikon className="h-5 w-5" />
          {rozetSayisi > 0 && <span className="absolute -right-1 -top-1 hidden h-2.5 w-2.5 rounded-full bg-[#ff5f56] group-open/baslik:!hidden md:group-data-[dar=true]/menu:block" />}
        </span>
        <span className="flex-1 truncate md:group-data-[dar=true]/menu:hidden"><Yazi k={yaziAnahtari("menu", ad)} v={ad} /></span>
        {rozetSayisi > 0 && (
          <span className="menu-rozet min-w-[1.375rem] rounded-full bg-[#e7222e] px-1.5 py-0.5 text-center text-xs font-bold leading-4 text-[#fff] group-open/baslik:hidden md:group-data-[dar=true]/menu:hidden">{rozetSayisi}</span>
        )}
        <OkKirilimIkonu className="h-3.5 w-3.5 shrink-0 text-white/30 transition-transform group-open/baslik:rotate-90 md:group-data-[dar=true]/menu:hidden" />
      </summary>
      {/* Alt menuler girintili: ust satirin simgesinden asagi inen ince kilavuz cizgi. Dar menude girinti yok. */}
      <div className={`relative mt-0.5 flex flex-col gap-0.5 ${cizgisiz ? "" : "before:absolute before:bottom-2 before:left-[22px] before:top-0.5 before:w-px before:bg-white/20"} md:group-data-[dar=true]/menu:before:hidden`}>
        {children}
      </div>
    </details>
  );
}

function AltBaslik({ children }: { children: React.ReactNode }) {
  return <p className="menu-altbaslik pl-9 pr-3 pt-1.5 text-xs font-semibold uppercase tracking-wide text-white/45 md:group-data-[dar=true]/menu:hidden">{children}</p>;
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
  telefondaGizli = false,
  rozetSayisi = 0,
  notrRozet = false,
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
  // Telefonda alt sekme cubugunda zaten var: Ana Sayfa listesinde tekrarlanmaz.
  telefondaGizli?: boolean;
  rozetSayisi?: number;
  // Sayi rozeti dikkat bildirmiyorsa (or. acik gorev sayisi): Sade gorunumde kirmizi degil, gri duz rakam.
  notrRozet?: boolean;
  // Katlanir bir basligin altindaki satir: girintili ve bir boy kucuk.
  alt?: boolean;
}) {
  const boy = alt ? "h-[17px] w-[17px]" : "h-5 w-5";
  const kutu = (
    <span aria-hidden="true" className={`menu-ikon relative grid shrink-0 place-items-center ${boy}`} style={{ color: renk }}>
      <Ikon className={boy} />
      {rozetSayisi > 0 && <span className="absolute -right-1 -top-1 hidden h-2.5 w-2.5 rounded-full bg-[#ff5f56] md:group-data-[dar=true]/menu:block" />}
    </span>
  );
  const gizle = telefondaGizli ? "max-md:hidden " : "";
  const olcu = `${gizle}menu-satir ${alt ? "menu-satir-alt min-h-10 py-1 pl-9 pr-3 text-sm md:min-h-[34px]" : "h-11 px-3 text-base md:h-[38px]"}`;

  if (!modul.aktif) {
    return (
      <span className={`${SATIR} ${olcu} text-white/30`} title="Bu bölüm henüz geliştirilmedi">
        <span className="opacity-40">{kutu}</span>
        <span className="flex-1 truncate md:group-data-[dar=true]/menu:hidden"><Yazi k={yaziAnahtari("menu", modul.ad)} v={modul.ad} /></span>
        <span className="rounded-full bg-white/[0.06] px-1.5 py-0.5 text-xs font-medium md:group-data-[dar=true]/menu:hidden">Yakında</span>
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
      <span className={`flex-1 ${alt ? "leading-tight" : "truncate"} md:group-data-[dar=true]/menu:hidden`}><Yazi k={yaziAnahtari("menu", modul.ad)} v={modul.ad} /></span>
      {rozetSayisi > 0 && (
        <span className={`menu-rozet ${notrRozet ? "menu-rozet-notr" : ""} min-w-[1.375rem] rounded-full bg-[#e7222e] px-1.5 py-0.5 text-center text-xs font-bold leading-4 text-[#fff] md:group-data-[dar=true]/menu:hidden`}>{rozetSayisi}</span>
      )}
    </Link>
  );
}

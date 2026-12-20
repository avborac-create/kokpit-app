// Gorunum tercihleri: tema modu, renk paleti, cam efekti kademesi.
// Tercih cookie'de "tema.cam.palet" bicimindedir (orn. "sistem.orta.fume");
// cookie, JS tarafindan okunabilir olmalidir (httpOnly DEGIL) cunku ilk
// boyamadan ONCE <head> icindeki satir ici betik onu okuyup <html>'e
// data-tema / data-cam / data-palet niteliklerini yazar (bkz. Next.js
// "preventing-flash-before-hydration" rehberi). Kalici kayit Kullanici
// tablosundadir; cookie yalnizca hizli/yanip sonmeyen ilk boyama icindir.

export const TEMA_MODLARI = ["acik", "koyu", "sistem"] as const;
export const CAM_KADEMELERI = ["kapali", "hafif", "orta", "yogun"] as const;
// Tek palet: Windows 11 (Fluent). Eski paletler 2026-12-15 kullanici karariyla kaldirildi;
// kayitli eski tercihler cozumlemede otomatik "fluent"e doner.
export const PALETLER = ["fluent"] as const;
// Yazi boyutu: <html> yazi tabani (rem) olceklenir.
// 17-19 Ara 2026 kullanici karari: en kucuk ve STANDART boyut eski "Buyuk" (%112,5); daha buyugu kisi kendi ayarlar.
// Eski kayitli "kucuk"/"buyuk" degerleri standarda (normal) doner; "cokbuyuk" aynen kalir.
// 20 Ara 2026 kullanici karari: STANDART = eski kaydiricida "%90" konumu (kok %101,25); bir kademe kucuk/buyuk hizli secenek.
export const PUNTO_KADEMELERI = ["kucuk", "normal", "buyuk", "cokbuyuk"] as const;
// Uygulama logosu: kullanici hesabina bagli secim (sol menu ve giris ekraninda gorunur).
export const LOGOLAR = ["k2", "k1", "k5", "s4"] as const;

export type TemaModu = (typeof TEMA_MODLARI)[number];
export type CamKademesi = (typeof CAM_KADEMELERI)[number];
export type Palet = (typeof PALETLER)[number];
export type SabitPunto = (typeof PUNTO_KADEMELERI)[number];
// Esnek secim: "p<N>" = standart boyutun %N'i (p100 = standart, en kucuk; p140 en buyuk), 5'er adim.
export type PuntoKademesi = SabitPunto | `p${number}`;
export const PUNTO_YUZDELERI: Record<SabitPunto, number> = { kucuk: 91.125, normal: 101.25, buyuk: 111.375, cokbuyuk: 125 };
export const PUNTO_STANDART_YUZDE = 101.25; // kok yazi boyutu (%)
export const PUNTO_EN_AZ = 80;
export const PUNTO_EN_COK = 140;
export const PUNTO_ADIM = 5;
export type Logo = (typeof LOGOLAR)[number];

export type GorunumTercihi = { tema: TemaModu; cam: CamKademesi; palet: Palet; punto: PuntoKademesi; logo: Logo };

export const VARSAYILAN_GORUNUM: GorunumTercihi = { tema: "koyu", cam: "orta", palet: "fluent", punto: "normal", logo: "k2" };

// Sol panel yogunlugu: yalniz sol menuyu ve Dosya Ekonomisi hesap menusunu etkiler (ana icerik
// puntosu degismez). Cihaza ozel (localStorage); varsayilan "normal" (20 Ara 2026); "kompakt" kullanicinin acik secimidir.
export const SOL_PANEL_YOGUNLUKLARI = ["kompakt", "normal"] as const;
export type SolPanelYogunlugu = (typeof SOL_PANEL_YOGUNLUKLARI)[number];
export const SOL_PANEL_ANAHTARI = "kokpit-sol-panel";
export const SOL_PANEL_ETIKETLERI: Record<SolPanelYogunlugu, string> = { kompakt: "Kompakt", normal: "Normal" };

export const GORUNUM_COOKIE_ADI = "kokpit_gorunum";
export const GORUNUM_COOKIE_OMRU_SN = 60 * 60 * 24 * 365;

export const TEMA_ETIKETLERI: Record<TemaModu, string> = {
  acik: "Açık",
  koyu: "Koyu",
  sistem: "Sistem",
};

export const PUNTO_ETIKETLERI: Record<PuntoKademesi, string> = {
  kucuk: "Küçük",
  normal: "Standart",
  buyuk: "Büyük",
  cokbuyuk: "Çok büyük",
};

export const CAM_ETIKETLERI: Record<CamKademesi, string> = {
  kapali: "Kapalı",
  hafif: "Hafif",
  orta: "Orta",
  yogun: "Yoğun",
};

export const LOGO_ETIKETLERI: Record<Logo, string> = {
  k2: "Lacivert",
  k1: "Zümrüt",
  k5: "Antrasit",
  s4: "Kırmızı ibre",
};

// Paletin menüdeki önizleme renkleri: [açık mod zemini, koyu mod zemini, vurgu].
export const PALET_BILGISI: Record<Palet, { ad: string; renkler: [string, string, string] }> = {
  fluent: { ad: "Windows 11 (Fluent, kompakt)", renkler: ["#F3F3F3", "#1F1F21", "#60CDFF"] },
};

function listedeMi<T extends string>(liste: readonly T[], deger: unknown): deger is T {
  return typeof deger === "string" && (liste as readonly string[]).includes(deger);
}

export const temaModuMu = (d: unknown): d is TemaModu => listedeMi(TEMA_MODLARI, d);
export const camKademesiMi = (d: unknown): d is CamKademesi => listedeMi(CAM_KADEMELERI, d);
export const paletMi = (d: unknown): d is Palet => listedeMi(PALETLER, d);
export const puntoMu = (d: unknown): d is PuntoKademesi => {
  if (listedeMi(PUNTO_KADEMELERI, d)) return true;
  if (typeof d !== "string" || !/^p\d{2,3}$/.test(d)) return false;
  const y = Number(d.slice(1));
  return y >= PUNTO_EN_AZ && y <= PUNTO_EN_COK;
};
// Kok yazi boyutu (%): sabit kademeler dogrudan, "p<N>" standardin %N'i.
export const puntoYuzdesi = (p: PuntoKademesi): number => (p.startsWith("p") ? (Number(p.slice(1)) * PUNTO_STANDART_YUZDE) / 100 : PUNTO_YUZDELERI[p as SabitPunto]);
// Kaydirici konumu: standardin yuzdesi (100 = standart).
export const puntoGoreli = (p: PuntoKademesi): number => Math.round((puntoYuzdesi(p) / PUNTO_STANDART_YUZDE) * 100);
// Gövde yazısının (text-sm) yaklaşık punto karşılığı: 0,9375rem × kök boyut × 0,75.
export const yaklasikPunto = (p: PuntoKademesi): number => Math.round(0.9375 * 16 * (puntoYuzdesi(p) / 100) * 0.75 * 10) / 10;
export const yuzdedenPunto = (y: number): PuntoKademesi => (Math.round(y) === 100 ? "normal" : `p${Math.round(y)}`);
export const logoMu = (d: unknown): d is Logo => listedeMi(LOGOLAR, d);

export function gorunumuCozumle(ham: string | null | undefined): GorunumTercihi {
  const [tema, cam, palet, punto, logo] = (ham ?? "").split(".");
  return {
    tema: temaModuMu(tema) ? tema : VARSAYILAN_GORUNUM.tema,
    cam: camKademesiMi(cam) ? cam : VARSAYILAN_GORUNUM.cam,
    palet: paletMi(palet) ? palet : VARSAYILAN_GORUNUM.palet,
    punto: puntoMu(punto) ? punto : VARSAYILAN_GORUNUM.punto,
    logo: logoMu(logo) ? logo : VARSAYILAN_GORUNUM.logo,
  };
}

export const gorunumuBirlestir = (t: GorunumTercihi) => `${t.tema}.${t.cam}.${t.palet}.${t.punto}.${t.logo}`;

// "sistem" secildiyse isletim sisteminin acik/koyu ayarina bakilir.
export function etkinTema(tema: TemaModu, sistemAcikMi: boolean): "acik" | "koyu" {
  return tema === "sistem" ? (sistemAcikMi ? "acik" : "koyu") : tema;
}

// <head> icinde ilk boyamadan once calisan satir ici betik. Hata olursa
// (cookie/matchMedia yok) sunucunun yazdigi varsayilan nitelikler kalir.
export const GORUNUM_BASLATMA_BETIGI = `(function(){try{var m=document.cookie.match(/(?:^|; )${GORUNUM_COOKIE_ADI}=([^;]*)/);var p=m?decodeURIComponent(m[1]).split("."):[];var T=["acik","koyu","sistem"],C=["kapali","hafif","orta","yogun"],K=["fluent"],P=["kucuk","normal","buyuk","cokbuyuk"],Z=/^p([89]\\d|1[0-3]\\d|140)$/,G=["k2","k1","k5","s4"];var t=T.indexOf(p[0])>-1?p[0]:"koyu",c=C.indexOf(p[1])>-1?p[1]:"orta",k=K.indexOf(p[2])>-1?p[2]:"fluent",u=(P.indexOf(p[3])>-1||Z.test(p[3]||""))?p[3]:"normal",g=G.indexOf(p[4])>-1?p[4]:"k2";if(t==="sistem")t=matchMedia("(prefers-color-scheme: light)").matches?"acik":"koyu";var d=document.documentElement;d.setAttribute("data-tema",t);d.setAttribute("data-cam","kapali");d.setAttribute("data-palet",k);if(u.charAt(0)==="p"){d.setAttribute("data-punto","ozel");d.style.setProperty("--punto-yuzde",u.slice(1)+"%")}else{d.setAttribute("data-punto",u);d.style.removeProperty("--punto-yuzde")}d.setAttribute("data-logo",g);if(localStorage.getItem("kokpit-sol-panel")!=="kompakt")d.setAttribute("data-sol","normal");var R={fluent:"#1f1f21"};var H=t==="acik"?"#ffffff":R[k];var M=document.querySelectorAll('meta[name="theme-color"]');for(var i=0;i<M.length;i++){M[i].removeAttribute("media");M[i].setAttribute("content",H)}}catch(e){}})()`;

// UYAP takip acilis XML'i (exchangeData 1.2): ilamsiz (Ornek 7), ilamli para alacagi (Ornek 4-5) ve cekle kambiyo (Ornek 10).
// Yapi ve nitelik sirasi, Objekt'in urettigi ve UYAP'ta kullanilan XML ile ayni tutulur.

import { FAIZ_DONEMLERI, type FaizTuru } from "./faiz";
import { takipHesabi, type AlacakKalemi, type MasrafParametreleri, type Tarife } from "./hesap";

export type Adres = { turu: "IKAMET" | "ISYERI" | "MERNIS"; adres: string; ilKodu?: string; il?: string; ilce?: string; ilceKodu?: string; cepTelefon?: string };

export type Vekil = {
  ad: string; soyad: string; tcKimlikNo: string; vergiNo: string; baroNo: string; buroAdi: string;
  cinsiyet: "E" | "K"; adres: Adres;
};

export type Taraf =
  | { tur: "KURUM"; unvan: string; vergiNo: string; vergiDairesi: string; mersisNo?: string; adres: Adres }
  | { tur: "KISI"; ad: string; soyad: string; tcKimlikNo: string; cinsiyet?: "E" | "K"; adres: Adres };

export type Cek = {
  seriNo: string; kocanNo?: string; kesideTarihi: string; kesideYeri: string; tutar: number; odemeYeri: string;
  ibrazTarihi: string; bankaAdi: string; subeAdi: string;
};

export type Ilam = {
  kurumAdi: string; ilamTarihi: string; esasYil: string; esasNo: string; kararYil: string; kararNo: string;
  davaAcilisTarihi: string; kesinlesmeTarihi: string; aciklama?: string;
};

export type Takip = {
  takipTarihi: string;
  /** Doluysa ilamli para alacagi takibidir (Ornek 4-5). */
  ilam?: Ilam;
  /** Ilamli tahliye takibinde bosaltilacak yerin adresi (HACIZ ve TAHLIYE). */
  tahliyeAdresi?: string;
  /** Talep metninin sonuna takibe ozgu ek (ornek: mutesselsil olmayan borclularin paylari). */
  talepEki?: string;
  /** Doluysa takip cekle kambiyo takibidir (Ornek 10). */
  cek?: Cek;
  alacakli: Taraf & { iban: string };
  borclular: (Taraf & { eTebligat?: boolean; vekil?: Vekil })[];
  vekil: Vekil;
  kalemler: AlacakKalemi[];
  /** Kullanicinin duzelttigi talep metni; bos ise kendiliginden yazilir. */
  talepMetni?: string;
  /** Fatura vb. alacagin numarasi (XML alacakNo). */
  alacakNo?: string;
  /** Kullanicinin duzelttigi belge dokumu; bos ise kalemlerden yazilir. */
  belgeAciklamasi?: string;
  masraf?: MasrafParametreleri;
  tarife?: Tarife;
};

const para = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const trTarih = (t: string, ayrac = "/") => t.split("-").reverse().join(ayrac);
const kalemAdi = (i: number) => (i ? `ASIL ALACAK ${i + 1}` : "ASIL ALACAK");
const tarafAdi = (t: Taraf) => (t.tur === "KURUM" ? t.unvan : `${t.ad} ${t.soyad}`);

const kacis = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!).replace(/[\r\n\t]+/g, " ");
const nit = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `${k}="${kacis(v)}"`).join(" ");

const adresSatiri = (id: string, a: Adres) =>
  `<adres ${nit({
    id,
    adresTuru: ADRES_TURLERI[a.turu][0],
    adresTuruAciklama: ADRES_TURLERI[a.turu][1],
    ilKodu: a.ilKodu ?? "", il: a.il ?? "", ilce: a.ilce ?? "", ilceKodu: a.ilceKodu ?? "", postaKodu: "",
    adres: a.adres, telefon: "", cepTelefon: a.cepTelefon ?? "", fax: "", elektronikPostaAdresi: "",
  })} />`;

const kisiSatiri = (id: string, k: { ad: string; soyad: string; tcKimlikNo: string; cinsiyet?: string; vergiNo?: string }, borclu = false, vergiNolu = true) =>
  `<kisiTumBilgileri ${nit({
    id, adi: k.ad, soyadi: k.soyad, oncekiSoyadi: "", babaAdi: "", anaAdi: "", dogumTarihi: "",
    tcKimlikNo: k.tcKimlikNo, cinsiyeti: k.cinsiyet ?? "", dogumYeri: "", nufusaKayitIlKodu: "", nufusaKayitIlceKodu: "",
    mahKoy: "", ciltNo: "", aileSiraNo: "", siraNo: "", cuzdanSeriNo: "", cuzdanNo: "", kayitNo: "", verildigiTarih: "",
    verildigiIlKodu: "", verildigiIlceKodu: "", verilisNedeni: borclu ? "" : "NFSVN00001", ybnNfsKayitliOldgYer: "",
    verildigiIlAdi: "", verildigiIlceAdi: "", ...(vergiNolu ? { vergiNo: k.vergiNo ?? "" } : {}),
  })} />`;

// Toplu XML'de kimlikler (id) dosyalar boyunca kesintisiz numaralanir.
function sayacUret() {
  const son: Record<string, number> = {};
  return (ad: string) => (son[ad] = (son[ad] ?? 0) + 1);
}
type Sayac = ReturnType<typeof sayacUret>;

function tarafBlogu(t: Taraf, alacakliIban: string | null, vekilId: string | null, no: Sayac): { id: string; satirlar: string[] } {
  const alacakli = alacakliIban !== null;
  const id = `taraf_${no("taraf")}`;
  const sira = no(alacakli ? "alacakli" : "borclu");
  const bilgiId = alacakli ? `kisiKurumBilgileri_${sira}` : `BorcluBilgileri_${sira}`;
  const ic: string[] = [];
  if (t.tur === "KURUM") {
    const kurum = {
      id: `kurum_${no("kurum")}`, kurumAdi: t.unvan, vergiNo: t.vergiNo, vergiDairesi: t.vergiDairesi,
      ticaretSicilNo: "", ticaretSicilNoVerildigiYer: "", kamuOzel: "O", sskIsyeriSicilNo: "",
    };
    const son = alacakli
      ? { harcDurumu: "1", mersisNo: t.mersisNo ?? "", detsisNo: "" }
      : { mersisNo: t.mersisNo ?? "", detsisNo: "", harcDurumu: "1" };
    ic.push(
      `<kisiKurumBilgileri ${nit({ ad: t.unvan, id: bilgiId })} >`,
      `  <kurum ${nit({ ...kurum, ...son })} />`,
    );
  } else {
    const kisiId = alacakli ? `kisiTumBilgileri_${no("kisi")}` : `BorcluTumBilgileri_${sira}`;
    ic.push(`<kisiKurumBilgileri ${nit({ ad: tarafAdi(t), id: bilgiId })} >`, `  ${kisiSatiri(kisiId, t, true)}`);
  }
  const adresId = alacakli ? `adres_${no("adres")}` : `badres_${no("badres")}`;
  ic.push(`  ${adresSatiri(adresId, t.adres)}`, `</kisiKurumBilgileri>`);
  ic.push(`<rolTur ${nit(alacakli ? { Rol: "ALACAKLI", rolID: "21" } : { Rol: "BORÇLU/MÜFLİS", rolID: "22" })} />`);
  if (alacakli) ic.push(`<iban ${nit({ no: alacakliIban })} />`);
  if (vekilId) ic.push(`<ref to="VekilKisi" id="${vekilId}" />`);
  return { id, satirlar: [`<taraf id="${id}">`, ...ic.map((x) => `  ${x}`), `</taraf>`] };
}

function vekilBlogu(v: Vekil, borclu: boolean, no: Sayac): { id: string; satirlar: string[] } {
  const n = no("vekil");
  const id = `VekilKisi_${n}`;
  return {
    id,
    satirlar: [
      `      <VekilKisi id="${id}">`,
      `        <vekil ${nit({
        id: `vekil_${n}`, baroNo: v.baroNo, tbbNo: "", avukatlikBuroAdi: v.buroAdi, tcKimlikNo: v.tcKimlikNo, adi: v.ad,
        soyadi: v.soyad, ...(borclu ? {} : { vergiNo: v.vergiNo }), vekilTipi: "B", kurumAvukatiMi: "H", sigortaliMi: "H",
        borcluVekiliMi: borclu ? "E" : "H",
      })} />`,
      `        ${kisiSatiri(`kisiTumBilgileri_${no("kisi")}`, v, false, !borclu)}`,
      `        ${adresSatiri(`adres_${no("adres")}`, v.adres)}`,
      `      </VekilKisi>`,
    ],
  };
}

// UYAP alacak kalemi kodlari (Objekt'in urettigi XML'lerden). tur: 1 asil, 2 faiz, 0 diger.
const KALEM_KODLARI = {
  "3": { ad: "Diğer Asıl Alacağı", tur: "1" },
  "6": { ad: "Diğer Faiz Alacağı", tur: "2" },
  "7168": { ad: "Asıl Alacak", tur: "1" },
  "7183": { ad: "Geçmiş Gün Faizi", tur: "2" },
  "7176": { ad: "Çek Tazminatı", tur: "0" },
  "8707": { ad: "Vekalet Ücreti", tur: "0" },
  "8714": { ad: "Yargı Giderleri", tur: "0" },
  "9728": { ad: "MASRAF", tur: "0" },
} as const;
const ADRES_TURLERI = {
  IKAMET: ["ADRTR00001", "Yurt İçi İkametgah Adresi"],
  ISYERI: ["ADRTR00002", "Yurt İçi İş Yeri Adresi"],
  MERNIS: ["ADRTR00008", "Mernis Adresi"],
} as const;
const FAIZ_UYAP = {
  AVANS: { kod: "FAIZT00007", ad: "Reeskont Avans", kisa: "Avans" },
  YASAL: { kod: "FAIZT00002", ad: "Adi Kanuni Faiz", kisa: "Yasal" },
} as const;
const CEK_DIGER = { CEK_TAZMINATI: "7176", MASRAF: "9728", VEKALET: "8707", KOMISYON: "9728" } as const;
const CEK_SORUMLULUK = "Çek tazminatı ve komisyonundan sadece keşideci ve aval veren yasal olarak sorumludur.";

function guncelOran(takipTarihi: string, turu: FaizTuru): number {
  const donem = FAIZ_DONEMLERI[turu].filter(([d]) => d <= takipTarihi).at(-1);
  if (!donem) throw new Error("Takip tarihi için faiz oranı yok.");
  return donem[1];
}

const faizlidir = (k: AlacakKalemi) => !k.tur || k.tur === "ASIL" || k.tur === "YARGILAMA_GIDERI";

/** ekCumle: takip turune ozgu ek (ornek: cekte "tazminat ve komisyondan yalniz kesideci ve aval veren sorumludur"). */
export function talepMetni(takipMiktari: number, kalemler: AlacakKalemi[], takipTarihi: string, ekCumle = "", sonEk = "", tahliyeAdresi = ""): string {
  const parcalar = kalemler.filter(faizlidir).map((k, i) => {
    const oran = String(guncelOran(takipTarihi, k.faizTuru)).replace(".", ",");
    return `${para(k.tutar)} TL ${k.ad ?? kalemAdi(i)}'a ${tahliyeAdresi ? "" : "takipten sonra "}işleyecek DEĞİŞEN ORANLARDA ${FAIZ_UYAP[k.faizTuru].kisa} (% ${oran})`;
  });
  const son = parcalar.pop();
  const liste = parcalar.length ? `${parcalar.join(", ")} ve ${son}` : son;
  return `${para(takipMiktari)} TL Toplam Alacağın İcra Masrafları, Vekalet Ücreti ve ${liste} faizi ile (hesapta hata ve fazlaya ilişkin hakları saklı tutarak ve tahsilde tekerrür olmamak kaydıyla) ${tahliyeAdresi ? `tahsili ile ${tahliyeAdresi} adresindeki mecurun tahliyesi` : "tahsili"} istemidir.${ekCumle ? ` ${ekCumle}` : ""} (Türk Borçlar Kanunu 100. madde gereği yapılacak kısmi ödemeler öncelikle alacağın faiz ve fer'ilerine sayılacaktır.)${sonEk ? ` ${sonEk}` : ""}`;
}

export const belgeAciklamasi = (kalemler: AlacakKalemi[]) =>
  kalemler
    .map((k) => `${k.belgeTarihi ? `${trTarih(k.belgeTarihi)} Tar. ` : ""}${para(k.tutar)} TL ${k.belgeNo ? `${k.belgeNo} NOLU ` : ""}FATURA ALACAĞI GEREĞİ`)
    .join("  ");

function eksikler(t: Takip): string[] {
  const eksik: string[] = [];
  if (!t.kalemler.length) eksik.push("alacak kalemi yok");
  if (!t.borclular.length) eksik.push("borçlu yok");
  if (t.kalemler.some((k) => !(k.tutar > 0))) eksik.push("tutarı olmayan kalem var");
  if (t.borclular.some((b) => !b.adres.adres.trim())) eksik.push("borçlu adresi eksik");
  if (!t.alacakli.iban.trim()) eksik.push("alacaklı IBAN eksik");
  if (t.cek && t.ilam) eksik.push("hem çek hem ilam girilmiş");
  if (!t.cek && !t.ilam && t.kalemler.some((k) => k.tur && k.tur !== "ASIL")) eksik.push("bu kalem türleri yalnız çek ya da ilam takibinde girilir");
  if (t.ilam && !(t.ilam.kurumAdi.trim() && t.ilam.esasNo && t.ilam.kararNo)) eksik.push("ilam bilgisi eksik");
  if (t.cek && !t.cek.seriNo.trim()) eksik.push("çek seri numarası eksik");
  return eksik;
}

function dosyaBlogu(t: Takip, no: Sayac): string[] {
  const h = takipHesabi(t.kalemler, t.takipTarihi, t.borclular, t.masraf, t.tarife);
  const vekil = vekilBlogu(t.vekil, false, no);
  // Ayni borclu vekili bir kez yazilir.
  const borcluVekilleri = new Map<Vekil, ReturnType<typeof vekilBlogu>>();
  for (const b of t.borclular) if (b.vekil && !borcluVekilleri.has(b.vekil)) borcluVekilleri.set(b.vekil, vekilBlogu(b.vekil, true, no));
  const taraflar = [
    tarafBlogu(t.alacakli, t.alacakli.iban, vekil.id, no),
    ...t.borclular.map((b) => tarafBlogu(b, null, b.vekil ? borcluVekilleri.get(b.vekil)!.id : null, no)),
  ];
  const refler = taraflar.map((x) => `<ref to="taraf" id="${x.id}" />`);

  const kalem = (kod: keyof typeof KALEM_KODLARI, tutar: number, kodAciklama: string, faiz?: FaizTuru) => {
    const kalemNo = no("kalem");
    return [
      `<alacakKalemi ${nit({
        id: `alacakKalemi_${kalemNo}`, alacakKalemKod: kod, alacakKalemAdi: KALEM_KODLARI[kod].ad,
        alacakKalemTutar: tutar.toFixed(2), alacakKalemIlkTutar: tutar.toFixed(2), alacakKalemTip: t.cek || t.ilam ? "0" : "3",
        tutarTur: "PRBRMTL", tutarAdi: "TL-Türk Lirası", sabitTaksitTarihi: "", dovizKurCevrimi: "", akdiFaiz: "",
        alacakKalemKodAciklama: kodAciklama, aciklama: "", alacakKalemKodTuru: KALEM_KODLARI[kod].tur,
      })} >`,
      ...refler.map((r) => `  ${r}`),
      ...(faiz
        ? [`    <faiz ${nit({
            id: `faiz_${no("faiz")}`, baslangicTarihi: trTarih(t.takipTarihi), bitisTarihi: "",
            faizOran: guncelOran(t.takipTarihi, faiz).toFixed(2).replace(".", ","),
            faizTipKod: FAIZ_UYAP[faiz].kod, faizTipKodAciklama: FAIZ_UYAP[faiz].ad, faizTutar: "", faizTutarTur: "",
            faizTutarTurAdi: "", faizSureTip: "2",
          })} />`]
        : []),
      `</alacakKalemi>`,
    ];
  };
  let asilNo = 0;
  const kalemSatirlari = h.satirlar.flatMap((s) => {
    const tur = s.tur ?? "ASIL";
    if (tur === "YARGILAMA_GIDERI") return kalem("8714", s.tutar, s.ad ?? "YARGILAMA GİDERİ", s.faizTuru);
    if (tur !== "ASIL") return kalem(CEK_DIGER[tur], s.tutar, s.ad ?? "");
    const ad = s.ad ?? kalemAdi(asilNo);
    asilNo += 1;
    const tipli = Boolean(t.cek || t.ilam);
    const islemisAd = `${ad}'ın DEĞİŞEN ORANLARDA  İŞLEMİŞ ${FAIZ_UYAP[s.faizTuru].kisa} FAİZİ`;
    return [
      ...kalem(tipli ? "7168" : "3", s.tutar, ad, s.faizTuru),
      ...(s.islemisFaiz > 0 ? kalem(tipli ? "7183" : "6", s.islemisFaiz, islemisAd) : []),
    ];
  });

  const ilkBelge = t.kalemler[0].belgeTarihi ?? t.takipTarihi;
  const girinti = (satirlar: string[], n: number) => satirlar.map((x) => " ".repeat(n) + x);

  return [
    `    <dosya ${nit({
      dosyaTuru: "0", takipTuru: t.ilam ? "0" : "1", takipYolu: t.cek ? "3" : t.ilam && !t.tahliyeAdresi ? "1" : "0", takipSekli: "0",
      alacaklininTalepEttigiHak: t.talepMetni?.trim() || talepMetni(h.takipMiktari, t.kalemler, t.takipTarihi, t.cek ? CEK_SORUMLULUK : "", t.talepEki?.trim(), t.tahliyeAdresi?.trim()),
      aciklama48e9: t.cek ? "H A C İ Z (KAMBİYO) (Örnek 10)" : t.tahliyeAdresi ? "HACİZ ve TAHLİYE (Örnek 4-5)" : t.ilam ? "H A C İ Z (Örnek 4-5)" : "H A C İ Z (Örnek 7)", aciklama48e5: "", BK84MaddeUygulansin: "E", BSMVUygulansin: "H",
      rehinIpotek15Aciklama: "", KKDFUygulansin: "H", dosyaBelirleyicisi: tarafAdi(t.borclular[0]),
      dosyaTipi: "Genel İcra Dairesi", mahiyetKodu: t.cek || t.ilam ? "4045" : "1407",
    })} >`,
    ...vekil.satirlar,
    ...[...borcluVekilleri.values()].flatMap((x) => x.satirlar),
    ...girinti(taraflar.flatMap((x) => x.satirlar), 6),
    t.ilam
      ? `      <ilam ${nit({
          id: `ilam_${no("ilam")}`, ilamTarihi: trTarih(t.ilam.ilamTarihi), ilamKararNoYil: t.ilam.kararYil, ilamKararSira: t.ilam.kararNo,
          ilamDosyaNoYil: t.ilam.esasYil, ilamDosyaSira: t.ilam.esasNo, ilamAciklama: t.ilam.aciklama ?? "",
          davaAcilisTarih: trTarih(t.ilam.davaAcilisTarihi), kesinlesmeTarih: trTarih(t.ilam.kesinlesmeTarihi),
          ilamKurumTip: "0", ilamKurumAd: t.ilam.kurumAdi,
        })} >`
      : t.cek
      ? `      <cek ${nit({
          id: `cek_${no("cek")}`, islemlerBasladimi: "H", kocanNo: t.cek.kocanNo ?? "", seriNo: t.cek.seriNo,
          kesideTarihi: trTarih(t.cek.kesideTarihi), kesideYeri: t.cek.kesideYeri, tutar: t.cek.tutar.toFixed(2),
          tutarTur: "PRBRMTL", tutarTurAciklama: "TL-Türk Lirası", odemeYeri: t.cek.odemeYeri,
          ibrazTarihi: trTarih(t.cek.ibrazTarihi), bankaID: "", bankaSubeKod: "", bankaAdi: t.cek.bankaAdi,
          bankaSubeAdi: t.cek.subeAdi, bankaSubeIl: "", bankaSubeIlce: "", bankaSubeAdres: "",
        })} >`
      : `      <digerAlacak ${nit({
          id: `digerAlacak_${no("digerAlacak")}`, digerAlacakAciklama: t.belgeAciklamasi?.trim() || belgeAciklamasi(t.kalemler),
          tarih: trTarih(ilkBelge), tutar: t.kalemler[0].tutar.toFixed(2), alacakNo: t.alacakNo ?? "", tutarTur: "PRBRMTL", tutarAdi: "TL-Türk Lirası",
        })} >`,
    ...girinti(kalemSatirlari, 8),
    t.ilam ? `      </ilam>` : t.cek ? `      </cek>` : `      </digerAlacak>`,
    `    </dosya>`,
  ];
}

/** XML'i uretir (tek dosya ya da toplu). Eksik bilgi varsa hicbir dosya uretmez, hepsini birden soyler. */
export function uyapXmlUret(takipler: Takip | Takip[]): string {
  const liste = Array.isArray(takipler) ? takipler : [takipler];
  if (!liste.length) throw new Error("UYAP XML üretilemedi: takip seçilmedi.");
  const eksik = liste.flatMap((t, i) => eksikler(t).map((e) => (liste.length > 1 ? `${i + 1}. dosyada ${e}` : e)));
  if (eksik.length) throw new Error(`UYAP XML üretilemedi: ${eksik.join(", ")}.`);
  const no = sayacUret();
  return [
    `<?xml version="1.0" encoding="UTF-8" ?>`,
    `<exchangeData>`,
    `  <exchangeHeader versiyon="1.2" />`,
    `  <dosyalar>`,
    ...liste.flatMap((t) => dosyaBlogu(t, no)),
    `  </dosyalar>`,
    `</exchangeData>`,
    ``,
  ].join("\r\n");
}

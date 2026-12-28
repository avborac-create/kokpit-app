// UYAP takip acilis XML'i (exchangeData 1.2), ilamsiz takip (Ornek 7).
// Yapi ve nitelik sirasi, Objekt'in urettigi ve UYAP'ta kullanilan XML ile ayni tutulur.

import { FAIZ_DONEMLERI } from "./faiz";
import { takipHesabi, type AlacakKalemi, type MasrafParametreleri, type Tarife } from "./hesap";

export type Adres = { turu: "IKAMET" | "ISYERI"; adres: string; ilceKodu?: string };

export type Vekil = {
  ad: string; soyad: string; tcKimlikNo: string; vergiNo: string; baroNo: string; buroAdi: string;
  cinsiyet: "E" | "K"; adres: Adres;
};

export type Taraf =
  | { tur: "KURUM"; unvan: string; vergiNo: string; vergiDairesi: string; mersisNo?: string; adres: Adres }
  | { tur: "KISI"; ad: string; soyad: string; tcKimlikNo: string; adres: Adres };

export type Takip = {
  takipTarihi: string;
  alacakli: Taraf & { iban: string };
  borclular: (Taraf & { eTebligat?: boolean })[];
  vekil: Vekil;
  kalemler: AlacakKalemi[];
  /** Kullanicinin duzelttigi talep metni; bos ise kendiliginden yazilir. */
  talepMetni?: string;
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
    adresTuru: a.turu === "IKAMET" ? "ADRTR00001" : "ADRTR00002",
    adresTuruAciklama: a.turu === "IKAMET" ? "Yurt İçi İkametgah Adresi" : "Yurt İçi İş Yeri Adresi",
    ilKodu: "", il: "", ilce: "", ilceKodu: a.ilceKodu ?? "", postaKodu: "",
    adres: a.adres, telefon: "", cepTelefon: "", fax: "", elektronikPostaAdresi: "",
  })} />`;

const kisiSatiri = (id: string, k: { ad: string; soyad: string; tcKimlikNo: string; cinsiyet?: string; vergiNo?: string }) =>
  `<kisiTumBilgileri ${nit({
    id, adi: k.ad, soyadi: k.soyad, oncekiSoyadi: "", babaAdi: "", anaAdi: "", dogumTarihi: "",
    tcKimlikNo: k.tcKimlikNo, cinsiyeti: k.cinsiyet ?? "", dogumYeri: "", nufusaKayitIlKodu: "", nufusaKayitIlceKodu: "",
    mahKoy: "", ciltNo: "", aileSiraNo: "", siraNo: "", cuzdanSeriNo: "", cuzdanNo: "", kayitNo: "", verildigiTarih: "",
    verildigiIlKodu: "", verildigiIlceKodu: "", verilisNedeni: "NFSVN00001", ybnNfsKayitliOldgYer: "",
    verildigiIlAdi: "", verildigiIlceAdi: "", vergiNo: k.vergiNo ?? "",
  })} />`;

function tarafBlogu(t: Taraf, sira: number, alacakliIban: string | null): string[] {
  const alacakli = alacakliIban !== null;
  const adresId = alacakli ? "adres_2" : `badres_${sira - 1}`;
  const ic: string[] = [];
  if (t.tur === "KURUM") {
    const kurum = {
      id: `kurum_${sira}`, kurumAdi: t.unvan, vergiNo: t.vergiNo, vergiDairesi: t.vergiDairesi,
      ticaretSicilNo: "", ticaretSicilNoVerildigiYer: "", kamuOzel: "O", sskIsyeriSicilNo: "",
    };
    const son = alacakli
      ? { harcDurumu: "1", mersisNo: t.mersisNo ?? "", detsisNo: "" }
      : { mersisNo: t.mersisNo ?? "", detsisNo: "", harcDurumu: "1" };
    ic.push(
      `<kisiKurumBilgileri ${nit({ ad: t.unvan, id: alacakli ? "kisiKurumBilgileri_1" : `BorcluBilgileri_${sira - 1}` })} >`,
      `  <kurum ${nit({ ...kurum, ...son })} />`,
      `  ${adresSatiri(adresId, t.adres)}`,
      `</kisiKurumBilgileri>`,
    );
  } else {
    // Gercek kisi taraf icin Objekt ornegi henuz gorulmedi; vekil blogundaki kisi yapisi kullaniliyor.
    ic.push(kisiSatiri(`kisiTumBilgileri_${sira + 1}`, t), adresSatiri(adresId, t.adres));
  }
  ic.push(`<rolTur ${nit(alacakli ? { Rol: "ALACAKLI", rolID: "21" } : { Rol: "BORÇLU/MÜFLİS", rolID: "22" })} />`);
  if (alacakli) ic.push(`<iban ${nit({ no: alacakliIban })} />`, `<ref to="VekilKisi" id="VekilKisi_1" />`);
  return [`<taraf id="taraf_${sira}">`, ...ic.map((s) => `  ${s}`), `</taraf>`];
}

function guncelOran(takipTarihi: string): string {
  const donem = FAIZ_DONEMLERI.AVANS.filter(([d]) => d <= takipTarihi).at(-1);
  if (!donem) throw new Error("Takip tarihi için avans faiz oranı yok.");
  return String(donem[1]).replace(".", ",");
}

/** ekCumle: takip turune ozgu ek (ornek: cekte "tazminat ve komisyondan yalniz kesideci ve aval veren sorumludur"). */
export function talepMetni(takipMiktari: number, kalemler: AlacakKalemi[], takipTarihi: string, ekCumle = ""): string {
  const oran = guncelOran(takipTarihi);
  const parcalar = kalemler.map(
    (k, i) => `${para(k.tutar)} TL ${kalemAdi(i)}'a takipten sonra işleyecek DEĞİŞEN ORANLARDA Avans (% ${oran})`,
  );
  const son = parcalar.pop();
  const liste = parcalar.length ? `${parcalar.join(", ")} ve ${son}` : son;
  return `${para(takipMiktari)} TL Toplam Alacağın İcra Masrafları, Vekalet Ücreti ve ${liste} faizi ile (hesapta hata ve fazlaya ilişkin hakları saklı tutarak ve tahsilde tekerrür olmamak kaydıyla) tahsili istemidir.${ekCumle ? ` ${ekCumle}` : ""} (Türk Borçlar Kanunu 100. madde gereği yapılacak kısmi ödemeler öncelikle alacağın faiz ve fer'ilerine sayılacaktır.)`;
}

export const belgeAciklamasi = (kalemler: AlacakKalemi[]) =>
  kalemler
    .map((k) => `${k.belgeTarihi ? `${trTarih(k.belgeTarihi)} Tar. ` : ""}${para(k.tutar)} TL ${k.belgeNo ? `${k.belgeNo} NOLU ` : ""}FATURA ALACAĞI GEREĞİ`)
    .join("  ");

/** XML'i uretir. Eksik ya da desteklenmeyen bilgi varsa dosya uretmez, hepsini birden soyler. */
export function uyapXmlUret(t: Takip): string {
  const eksik: string[] = [];
  if (!t.kalemler.length) eksik.push("alacak kalemi yok");
  if (!t.borclular.length) eksik.push("borçlu yok");
  if (t.kalemler.some((k) => !(k.tutar > 0))) eksik.push("tutarı olmayan kalem var");
  if (t.kalemler.some((k) => k.faizTuru !== "AVANS")) eksik.push("yasal faizin UYAP kodu henüz doğrulanmadı");
  if (t.borclular.some((b) => !b.adres.adres.trim())) eksik.push("borçlu adresi eksik");
  if (!t.alacakli.iban.trim()) eksik.push("alacaklı IBAN eksik");
  if (eksik.length) throw new Error(`UYAP XML üretilemedi: ${eksik.join(", ")}.`);

  const h = takipHesabi(t.kalemler, t.takipTarihi, t.borclular, t.masraf, t.tarife);
  const taraflar = [t.alacakli, ...t.borclular];
  const oran = guncelOran(t.takipTarihi);
  const refler = taraflar.map((_, i) => `<ref to="taraf" id="taraf_${i + 1}" />`);

  let no = 0;
  let faizNo = 0;
  const kalem = (kod: "3" | "6", tutar: number, kodAciklama: string, faizli: boolean) => {
    no += 1;
    return [
      `<alacakKalemi ${nit({
        id: `alacakKalemi_${no}`, alacakKalemKod: kod, alacakKalemAdi: kod === "3" ? "Diğer Asıl Alacağı" : "Diğer Faiz Alacağı",
        alacakKalemTutar: tutar.toFixed(2), alacakKalemIlkTutar: tutar.toFixed(2), alacakKalemTip: "3",
        tutarTur: "PRBRMTL", tutarAdi: "TL-Türk Lirası", sabitTaksitTarihi: "", dovizKurCevrimi: "", akdiFaiz: "",
        alacakKalemKodAciklama: kodAciklama, aciklama: "", alacakKalemKodTuru: kod === "3" ? "1" : "2",
      })} >`,
      ...refler.map((r) => `  ${r}`),
      ...(faizli
        ? [`    <faiz ${nit({
            id: `faiz_${++faizNo}`, baslangicTarihi: trTarih(t.takipTarihi), bitisTarihi: "", faizOran: oran,
            faizTipKod: "FAIZT00007", faizTipKodAciklama: "Reeskont Avans", faizTutar: "", faizTutarTur: "",
            faizTutarTurAdi: "", faizSureTip: "2",
          })} />`]
        : []),
      `</alacakKalemi>`,
    ];
  };
  const kalemSatirlari = h.satirlar.flatMap((s, i) => [
    ...kalem("3", s.tutar, kalemAdi(i), true),
    ...(s.islemisFaiz > 0 ? kalem("6", s.islemisFaiz, `${kalemAdi(i)}'ın DEĞİŞEN ORANLARDA  İŞLEMİŞ Avans FAİZİ`, false) : []),
  ]);

  const v = t.vekil;
  const ilkBelge = t.kalemler[0].belgeTarihi ?? t.takipTarihi;
  const girinti = (satirlar: string[], n: number) => satirlar.map((s) => " ".repeat(n) + s);

  return [
    `<?xml version="1.0" encoding="UTF-8" ?>`,
    `<exchangeData>`,
    `  <exchangeHeader versiyon="1.2" />`,
    `  <dosyalar>`,
    `    <dosya ${nit({
      dosyaTuru: "0", takipTuru: "1", takipYolu: "0", takipSekli: "0",
      alacaklininTalepEttigiHak: t.talepMetni?.trim() || talepMetni(h.takipMiktari, t.kalemler, t.takipTarihi),
      aciklama48e9: "H A C İ Z (Örnek 7)", aciklama48e5: "", BK84MaddeUygulansin: "E", BSMVUygulansin: "H",
      rehinIpotek15Aciklama: "", KKDFUygulansin: "H", dosyaBelirleyicisi: tarafAdi(t.borclular[0]),
      dosyaTipi: "Genel İcra Dairesi", mahiyetKodu: "1407",
    })} >`,
    `      <VekilKisi id="VekilKisi_1">`,
    `        <vekil ${nit({
      id: "vekil_1", baroNo: v.baroNo, tbbNo: "", avukatlikBuroAdi: v.buroAdi, tcKimlikNo: v.tcKimlikNo, adi: v.ad,
      soyadi: v.soyad, vergiNo: v.vergiNo, vekilTipi: "B", kurumAvukatiMi: "H", sigortaliMi: "H", borcluVekiliMi: "H",
    })} />`,
    `        ${kisiSatiri("kisiTumBilgileri_1", v)}`,
    `        ${adresSatiri("adres_1", v.adres)}`,
    `      </VekilKisi>`,
    ...girinti(taraflar.flatMap((x, i) => tarafBlogu(x, i + 1, i === 0 ? t.alacakli.iban : null)), 6),
    `      <digerAlacak ${nit({
      id: "digerAlacak_1", digerAlacakAciklama: t.belgeAciklamasi?.trim() || belgeAciklamasi(t.kalemler),
      tarih: trTarih(ilkBelge), tutar: t.kalemler[0].tutar.toFixed(2), alacakNo: "", tutarTur: "PRBRMTL", tutarAdi: "TL-Türk Lirası",
    })} >`,
    ...girinti(kalemSatirlari, 8),
    `      </digerAlacak>`,
    `    </dosya>`,
    `  </dosyalar>`,
    `</exchangeData>`,
    ``,
  ].join("\r\n");
}

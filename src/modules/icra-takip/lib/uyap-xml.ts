// UYAP takip acilis XML'i (exchangeData 1.2). Tek XML'de bir ya da cok takip.
// Ornek 7 (ilamsiz), 4-5 (ilamli; tahliyeli), 10 (cek, bono), 13 (kira), 2 (menkul teslimi).
// Yapi ve nitelik sirasi, Objekt'in urettigi ve UYAP'in kabul ettigi XML ile ayni tutulur.

import { FAIZ_DONEMLERI, type FaizTuru } from "./faiz";
import { takipHesabi, type AlacakKalemi, type MasrafParametreleri, type Tarife } from "./hesap";

const ADRES_TURLERI = {
  IKAMET: ["ADRTR00001", "Yurt İçi İkametgah Adresi"],
  ISYERI: ["ADRTR00002", "Yurt İçi İş Yeri Adresi"],
  MERNIS: ["ADRTR00008", "Mernis Adresi"],
  MERSIS: ["ADRTR00011", "Mersis Adresi"],
} as const;

export type Adres = {
  turu: keyof typeof ADRES_TURLERI; adres: string; ilKodu?: string; il?: string; ilce?: string; ilceKodu?: string;
  postaKodu?: string; telefon?: string; cepTelefon?: string; fax?: string; eposta?: string;
};

export type Vekil = {
  ad: string; soyad: string; tcKimlikNo: string; vergiNo?: string; baroNo: string; buroAdi: string;
  cinsiyet: "E" | "K"; adres: Adres; verilisNedeni?: string; vekilTipi?: string; kurumAvukati?: "E" | "H"; sigortali?: "E" | "H";
};

export type Taraf =
  | { tur: "KURUM"; unvan: string; vergiNo: string; vergiDairesi: string; mersisNo?: string; ticaretSicilNo?: string; adres: Adres }
  | { tur: "KISI"; ad: string; soyad: string; tcKimlikNo: string; cinsiyet?: "E" | "K"; vergiNo?: string; verilisNedeni?: string; adres: Adres };

export type Alacakli = Taraf & { iban: string; vekil?: Vekil };
export type Borclu = Taraf & { eTebligat?: boolean; vekil?: Vekil; /** Borclunun vasisi: taraf rolu VASİ olur. */ vasi?: boolean };

export type Ilam = {
  tur: "ILAM"; kurumAdi: string; kurumTipi?: string; ilamTarihi: string; esasYil: string; esasNo: string;
  kararYil: string; kararNo: string; davaAcilisTarihi: string; kesinlesmeTarihi: string; aciklama?: string;
};
export type Cek = {
  tur: "CEK"; seriNo: string; kocanNo?: string; kesideTarihi: string; kesideYeri: string; tutar: number; odemeYeri: string;
  ibrazTarihi: string; bankaId?: string; bankaSubeKod?: string; bankaAdi: string; subeAdi: string;
  subeIl?: string; subeIlce?: string; subeAdres?: string;
};
export type Senet = {
  tur: "SENET"; tanzimTarihi: string; vadeTarihi: string; tutar: number; pulDegeri?: string; odemeYeri: string; tanzimYeri: string;
};
export type Kontrat = {
  tur: "KONTRAT"; sozluBelgeli: string; tutar: number; baslangicTarihi: string; bitisTarihi: string; sure?: string;
  pulDegeri?: string; olmasiGerekenPul?: string; aciklama: string; hazirlanisTarihi: string; adresAciklama: string;
  /** Kiralanan yerin adresi. */
  adres: Adres;
};
export type Diger = { tur: "DIGER"; aciklama?: string; tarih?: string; alacakNo?: string; tutar?: number };
export type Dayanak = Ilam | Cek | Senet | Kontrat | Diger;

export type TakipOrnegi = "2" | "4-5" | "4-5-TAHLIYE" | "7" | "10" | "13";

export type Takip = {
  takipTarihi: string;
  ornek: TakipOrnegi;
  /** UYAP mahiyet kodu; verilmezse ornege gore. Bos metin: XML'e yazilmaz. */
  mahiyetKodu?: string;
  alacakli: Alacakli;
  digerAlacaklilar?: Alacakli[];
  borclular: Borclu[];
  vekil: Vekil;
  /** Takibin dayanaklari (ilam, cek, senet, kontrat, fatura vb.). Kalemler `dayanak` sirasiyla bunlara baglanir. */
  dayanaklar: Dayanak[];
  kalemler: AlacakKalemi[];
  /** Ilamli tahliyede bosaltilacak yerin adresi (talep metnine girer). */
  tahliyeAdresi?: string;
  /** Talep metninin sonuna takibe ozgu ek (ornek: mutesselsil olmayan borclularin paylari). */
  talepEki?: string;
  /** Kullanicinin duzelttigi talep metni; bos ise kendiliginden yazilir. */
  talepMetni?: string;
  masraf?: MasrafParametreleri;
  tarife?: Tarife;
};

const ORNEKLER: Record<TakipOrnegi, { takipTuru: string; takipYolu: string; takipSekli: string; aciklama: string; mahiyet: string }> = {
  "2": { takipTuru: "0", takipYolu: "0", takipSekli: "0", aciklama: "HACİZ ve MENKUL TESLİMİ (Örnek 2)", mahiyet: "4045" },
  "4-5": { takipTuru: "0", takipYolu: "1", takipSekli: "0", aciklama: "H A C İ Z (Örnek 4-5)", mahiyet: "4045" },
  "4-5-TAHLIYE": { takipTuru: "0", takipYolu: "0", takipSekli: "0", aciklama: "HACİZ ve TAHLİYE (Örnek 4-5)", mahiyet: "4045" },
  "7": { takipTuru: "1", takipYolu: "0", takipSekli: "0", aciklama: "H A C İ Z (Örnek 7)", mahiyet: "1407" },
  "10": { takipTuru: "1", takipYolu: "3", takipSekli: "0", aciklama: "H A C İ Z (KAMBİYO) (Örnek 10)", mahiyet: "4045" },
  "13": { takipTuru: "1", takipYolu: "4", takipSekli: "1", aciklama: "HACİZ ve TAHLİYE (Örnek 13)", mahiyet: "4045" },
};

// UYAP alacak kalemi kodlari. tur: 1 asil, 2 faiz, 0 diger.
const KALEM_KODLARI = {
  "2": { ad: "Kontrat Asıl Alacağı", tur: "1" },
  "3": { ad: "Diğer Asıl Alacağı", tur: "1" },
  "6": { ad: "Diğer Faiz Alacağı", tur: "2" },
  "9": { ad: "Kontrat Faiz Alacağı", tur: "2" },
  "7168": { ad: "Asıl Alacak", tur: "1" },
  "7169": { ad: "Protesto Masrafı", tur: "0" },
  "7176": { ad: "Çek Tazminatı", tur: "0" },
  "7183": { ad: "Geçmiş Gün Faizi", tur: "2" },
  "8707": { ad: "Vekalet Ücreti", tur: "0" },
  "8714": { ad: "Yargı Giderleri", tur: "0" },
  "9728": { ad: "MASRAF", tur: "0" },
} as const;
type KalemKodu = keyof typeof KALEM_KODLARI;
const DIGER_KALEM = {
  CEK_TAZMINATI: "7176", YARGILAMA_GIDERI: "8714", MASRAF: "9728", VEKALET: "8707", KOMISYON: "9728", PROTESTO: "7169",
} as const;

// Dayanaga gore asil/faiz kalem kodu ve kalem tipi.
const KOD_AILESI = {
  ILAM: { asil: "7168", faiz: "7183", tip: "0" },
  CEK: { asil: "7168", faiz: "7183", tip: "0" },
  SENET: { asil: "7168", faiz: "7183", tip: "0" },
  KONTRAT: { asil: "2", faiz: "9", tip: "2" },
  DIGER: { asil: "3", faiz: "6", tip: "3" },
} as const;

const FAIZ_UYAP = {
  AVANS: { kod: "FAIZT00007", ad: "Reeskont Avans", kisa: "Avans" },
  YASAL: { kod: "FAIZT00002", ad: "Adi Kanuni Faiz", kisa: "Yasal" },
  DIGER: { kod: "FAIZT00003", ad: "Diğer", kisa: "Diğer" },
} as const;
const CEK_SORUMLULUK = "Çek tazminatı ve komisyonundan sadece keşideci ve aval veren yasal olarak sorumludur.";

const para = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const trTarih = (t: string) => t.split("-").reverse().join("/");
const kalemAdi = (i: number) => (i ? `ASIL ALACAK ${i + 1}` : "ASIL ALACAK");
const tarafAdi = (t: Taraf) => (t.tur === "KURUM" ? t.unvan : `${t.ad} ${t.soyad}`);
// Varsayilan: asil alacak ve yargilama gideri faizli; `faizsiz` ile her kalemde degistirilebilir.
const faizlidir = (k: AlacakKalemi) => (k.faizsiz === undefined ? !k.tur || k.tur === "ASIL" || k.tur === "YARGILAMA_GIDERI" : !k.faizsiz);

function faizOrani(k: AlacakKalemi, takipTarihi: string): number {
  if (k.faizOrani !== undefined) return k.faizOrani;
  if (k.faizTuru === "DIGER") throw new Error("“Diğer” faiz türünde oran elle girilmeli.");
  const donem = FAIZ_DONEMLERI[k.faizTuru as FaizTuru].filter(([d]) => d <= takipTarihi).at(-1);
  if (!donem) throw new Error("Takip tarihi için faiz oranı yok.");
  return donem[1];
}

const kacis = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!).replace(/[\r\n\t]+/g, " ");
const nit = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `${k}="${kacis(v)}"`).join(" ");

const adresSatiri = (id: string, a: Adres) =>
  `<adres ${nit({
    id, adresTuru: ADRES_TURLERI[a.turu][0], adresTuruAciklama: ADRES_TURLERI[a.turu][1],
    ilKodu: a.ilKodu ?? "", il: a.il ?? "", ilce: a.ilce ?? "", ilceKodu: a.ilceKodu ?? "", postaKodu: a.postaKodu ?? "",
    adres: a.adres, telefon: a.telefon ?? "", cepTelefon: a.cepTelefon ?? "", fax: a.fax ?? "", elektronikPostaAdresi: a.eposta ?? "",
  })} />`;

const kisiSatiri = (id: string, k: { ad: string; soyad: string; tcKimlikNo: string; cinsiyet?: string; vergiNo?: string }, verilisNedeni: string) =>
  `<kisiTumBilgileri ${nit({
    id, adi: k.ad, soyadi: k.soyad, oncekiSoyadi: "", babaAdi: "", anaAdi: "", dogumTarihi: "",
    tcKimlikNo: k.tcKimlikNo, cinsiyeti: k.cinsiyet ?? "", dogumYeri: "", nufusaKayitIlKodu: "", nufusaKayitIlceKodu: "",
    mahKoy: "", ciltNo: "", aileSiraNo: "", siraNo: "", cuzdanSeriNo: "", cuzdanNo: "", kayitNo: "", verildigiTarih: "",
    verildigiIlKodu: "", verildigiIlceKodu: "", verilisNedeni, ybnNfsKayitliOldgYer: "",
    verildigiIlAdi: "", verildigiIlceAdi: "", ...(k.vergiNo === undefined ? {} : { vergiNo: k.vergiNo }),
  })} />`;

// Toplu XML'de kimlikler (id) dosyalar boyunca kesintisiz numaralanir.
function sayacUret() {
  const son: Record<string, number> = {};
  return (ad: string) => (son[ad] = (son[ad] ?? 0) + 1);
}
type Sayac = ReturnType<typeof sayacUret>;
type Blok = { id: string; satirlar: string[] };

function vekilBlogu(v: Vekil, borclu: boolean, no: Sayac): Blok {
  const n = no("vekil");
  const id = `VekilKisi_${n}`;
  return {
    id,
    satirlar: [
      `<VekilKisi id="${id}">`,
      `  <vekil ${nit({
        id: `vekil_${n}`, baroNo: v.baroNo, tbbNo: "", avukatlikBuroAdi: v.buroAdi, tcKimlikNo: v.tcKimlikNo, adi: v.ad,
        soyadi: v.soyad, ...(v.vergiNo === undefined ? {} : { vergiNo: v.vergiNo }), vekilTipi: v.vekilTipi ?? "B",
        kurumAvukatiMi: v.kurumAvukati ?? "H", sigortaliMi: v.sigortali ?? "H", borcluVekiliMi: borclu ? "E" : "H",
      })} />`,
      `  ${kisiSatiri(`kisiTumBilgileri_${no("kisi")}`, v, v.verilisNedeni ?? "NFSVN00001")}`,
      `  ${adresSatiri(`adres_${no("adres")}`, v.adres)}`,
      `</VekilKisi>`,
    ],
  };
}

function tarafBlogu(t: Alacakli | Borclu, alacakli: boolean, vekilId: string | null, no: Sayac): Blok {
  const id = `taraf_${no("taraf")}`;
  const sira = no(alacakli ? "alacakli" : "borclu");
  const bilgiId = alacakli ? `kisiKurumBilgileri_${sira}` : `BorcluBilgileri_${sira}`;
  const ic = [`<kisiKurumBilgileri ${nit({ ad: tarafAdi(t), id: bilgiId })} >`];
  if (t.tur === "KURUM") {
    const kurum = {
      id: `kurum_${no("kurum")}`, kurumAdi: t.unvan, vergiNo: t.vergiNo, vergiDairesi: t.vergiDairesi,
      ticaretSicilNo: t.ticaretSicilNo ?? "", ticaretSicilNoVerildigiYer: "", kamuOzel: "O", sskIsyeriSicilNo: "",
    };
    const son = alacakli
      ? { harcDurumu: "1", mersisNo: t.mersisNo ?? "", detsisNo: "" }
      : { mersisNo: t.mersisNo ?? "", detsisNo: "", harcDurumu: "1" };
    ic.push(`  <kurum ${nit({ ...kurum, ...son })} />`);
  } else {
    const kisiId = alacakli ? `kisiTumBilgileri_${no("kisi")}` : `BorcluTumBilgileri_${no("borcluKisi")}`;
    ic.push(`  ${kisiSatiri(kisiId, { ...t, vergiNo: t.vergiNo ?? "" }, t.verilisNedeni ?? "")}`);
  }
  const adresId = alacakli ? `adres_${no("adres")}` : `badres_${no("badres")}`;
  ic.push(`  ${adresSatiri(adresId, t.adres)}`, `</kisiKurumBilgileri>`);
  const rol = alacakli ? { Rol: "ALACAKLI", rolID: "21" } : (t as Borclu).vasi ? { Rol: "VASİ", rolID: "31" } : { Rol: "BORÇLU/MÜFLİS", rolID: "22" };
  ic.push(`<rolTur ${nit(rol)} />`);
  if (alacakli) ic.push(`<iban ${nit({ no: (t as Alacakli).iban })} />`);
  if (vekilId) ic.push(`<ref to="VekilKisi" id="${vekilId}" />`);
  return { id, satirlar: [`<taraf id="${id}">`, ...ic.map((x) => `  ${x}`), `</taraf>`] };
}

/** ekCumle: takip turune ozgu ek (cekte sorumluluk); sonEk: parantezden sonra gelen takibe ozgu not. */
export function talepMetni(takipMiktari: number, kalemler: AlacakKalemi[], takipTarihi: string, ekCumle = "", sonEk = "", tahliyeAdresi = ""): string {
  let asilNo = 0;
  const parcalar = kalemler.filter(faizlidir).map((k) => {
    const ad = k.ad ?? kalemAdi(asilNo++);
    const oran = String(faizOrani(k, takipTarihi)).replace(".", ",");
    return `${para(k.tutar)} TL ${ad}'a ${tahliyeAdresi ? "" : "takipten sonra "}işleyecek DEĞİŞEN ORANLARDA ${FAIZ_UYAP[k.faizTuru].kisa} (% ${oran})`;
  });
  const son = parcalar.pop();
  const liste = parcalar.length ? `${parcalar.join(", ")} ve ${son}` : son;
  const tahsil = tahliyeAdresi ? `tahsili ile ${tahliyeAdresi} adresindeki mecurun tahliyesi` : "tahsili";
  return `${para(takipMiktari)} TL Toplam Alacağın İcra Masrafları, Vekalet Ücreti ve ${liste} faizi ile (hesapta hata ve fazlaya ilişkin hakları saklı tutarak ve tahsilde tekerrür olmamak kaydıyla) ${tahsil} istemidir.${ekCumle ? ` ${ekCumle}` : ""} (Türk Borçlar Kanunu 100. madde gereği yapılacak kısmi ödemeler öncelikle alacağın faiz ve fer'ilerine sayılacaktır.)${sonEk ? ` ${sonEk}` : ""}`;
}

export const belgeAciklamasi = (kalemler: AlacakKalemi[]) =>
  kalemler
    .map((k) => `${k.belgeTarihi ? `${trTarih(k.belgeTarihi)} Tar. ` : ""}${para(k.tutar)} TL ${k.belgeNo ? `${k.belgeNo} NOLU ` : ""}FATURA ALACAĞI GEREĞİ`)
    .join("  ");

function eksikler(t: Takip): string[] {
  const e: string[] = [];
  if (!t.kalemler.length) e.push("alacak kalemi yok");
  if (!t.dayanaklar.length) e.push("takibin dayanağı yok");
  if (!t.borclular.length) e.push("borçlu yok");
  if (t.kalemler.some((k) => !(k.tutar > 0))) e.push("tutarı olmayan kalem var");
  if (t.kalemler.some((k) => (k.dayanak ?? 0) >= Math.max(t.dayanaklar.length, 1))) e.push("dayanağı olmayan kalem var");
  if (t.kalemler.some((k) => k.faizTuru === "DIGER" && faizlidir(k) && k.faizOrani === undefined)) e.push("“Diğer” faiz oranı eksik");
  // Mernis/Mersis adresi daire tarafindan cekilir; digerlerinde adres yazilmali.
  if (t.borclular.some((b) => !b.vasi && !b.adres.adres.trim() && !b.adres.ilce && (b.adres.turu === "IKAMET" || b.adres.turu === "ISYERI"))) e.push("borçlu adresi eksik");
  if (!t.alacakli.iban.trim()) e.push("alacaklı IBAN eksik");
  // Objekt'in toplu hazirlamada verdigi UYAP on kontrolleri.
  for (const a of [t.alacakli, ...(t.digerAlacaklilar ?? [])]) if (a.tur === "KISI" && !a.tcKimlikNo.trim()) e.push("müvekkilin TC kimlik numarası eksik");
  if ([t.alacakli, ...(t.digerAlacaklilar ?? []), ...t.borclular].some((x) => /[()]/.test(tarafAdi(x)))) e.push("unvan ya da adda parantez var (UYAP kabul etmiyor)");
  for (const d of t.dayanaklar) {
    if (d.tur === "CEK" && !d.seriNo.trim()) e.push("çek seri numarası eksik");
    if (d.tur === "ILAM" && !d.kurumAdi.trim()) e.push("ilam bilgisi eksik");
    if (d.tur === "SENET" && !(d.vadeTarihi && d.tutar > 0)) e.push("senet bilgisi eksik");
  }
  return e;
}

/** Dayanak ogesinin acilis etiketi, ic satirlari ve kapanisi. */
function dayanakBlogu(d: Dayanak, t: Takip, kalemSatirlari: string[], kalemler: AlacakKalemi[], no: Sayac): string[] {
  const icli = (ad: string, o: Record<string, string>, sonrasi: string[] = []) => [
    `<${ad} ${nit(o)} >`, ...kalemSatirlari.map((x) => `  ${x}`), ...sonrasi, `</${ad}>`,
  ];
  const tl = { tutarTur: "PRBRMTL", tutarAdi: "TL-Türk Lirası" };
  switch (d.tur) {
    case "ILAM":
      return icli("ilam", {
        id: `ilam_${no("ilam")}`, ilamTarihi: trTarih(d.ilamTarihi), ilamKararNoYil: d.kararYil, ilamKararSira: d.kararNo,
        ilamDosyaNoYil: d.esasYil, ilamDosyaSira: d.esasNo, ilamAciklama: d.aciklama ?? "",
        davaAcilisTarih: trTarih(d.davaAcilisTarihi), kesinlesmeTarih: trTarih(d.kesinlesmeTarihi),
        ilamKurumTip: d.kurumTipi ?? "0", ilamKurumAd: d.kurumAdi,
      });
    case "CEK":
      return icli("cek", {
        id: `cek_${no("cek")}`, islemlerBasladimi: "H", kocanNo: d.kocanNo ?? "", seriNo: d.seriNo,
        kesideTarihi: trTarih(d.kesideTarihi), kesideYeri: d.kesideYeri, tutar: d.tutar.toFixed(2),
        tutarTur: "PRBRMTL", tutarTurAciklama: "TL-Türk Lirası", odemeYeri: d.odemeYeri,
        ibrazTarihi: trTarih(d.ibrazTarihi), bankaID: d.bankaId ?? "", bankaSubeKod: d.bankaSubeKod ?? "", bankaAdi: d.bankaAdi,
        bankaSubeAdi: d.subeAdi, bankaSubeIl: d.subeIl ?? "", bankaSubeIlce: d.subeIlce ?? "", bankaSubeAdres: d.subeAdres ?? "",
      });
    case "SENET":
      return icli("senet", {
        id: `senet_${no("senet")}`, islemlerBasladimi: "H", tanzimTarihi: trTarih(d.tanzimTarihi), belgeninTutari: d.tutar.toFixed(2),
        ...tl, uzerindekiPulunDegeri: d.pulDegeri ?? "", odemeYeri: d.odemeYeri, tanzimYeri: d.tanzimYeri, vadeTarihi: trTarih(d.vadeTarihi),
      });
    case "KONTRAT": {
      const n = no("kontrat");
      const kontrat = icli("kontrat", {
        id: `kontrat_${n}`, sozlesmeSozluBelgeli: d.sozluBelgeli, belgeninTutari: d.tutar.toFixed(2), tutarTur: "PRBRMTL",
        gecerlilikBaslangicTarihi: trTarih(d.baslangicTarihi), gecerlilikSonlanmaTarihi: trTarih(d.bitisTarihi),
        gecerliOlduguSure: d.sure ?? "", uzerindekiPulDegeri: d.pulDegeri ?? "", olmasiGerekenPulDegeri: d.olmasiGerekenPul ?? "",
        aciklama: d.aciklama, belgeIslemleriBaslatiliyormu: "H", hazirlanisTarihi: trTarih(d.hazirlanisTarihi),
        tutarTurAciklama: "TL-Türk Lirası", adresAciklama: d.adresAciklama,
      });
      return [`<kontratKefil id="kontratKefil_${n}">`, ...kontrat.map((x) => `  ${x}`), `  ${adresSatiri(`badres_${no("badres")}`, d.adres)}`, `</kontratKefil>`];
    }
    case "DIGER": {
      const ilk = kalemler[0];
      return icli("digerAlacak", {
        id: `digerAlacak_${no("digerAlacak")}`, digerAlacakAciklama: d.aciklama ?? belgeAciklamasi(kalemler),
        tarih: trTarih(d.tarih ?? ilk?.belgeTarihi ?? t.takipTarihi), tutar: (d.tutar ?? ilk?.tutar ?? 0).toFixed(2),
        alacakNo: d.alacakNo ?? "", ...tl,
      });
    }
  }
}

function dosyaBlogu(t: Takip, no: Sayac): string[] {
  const o = ORNEKLER[t.ornek];
  const alacaklilar = [t.alacakli, ...(t.digerAlacaklilar ?? [])];
  // Ayni vekil bir kez yazilir; once alacakli, sonra borclu vekilleri.
  const vekiller = new Map<Vekil, Blok>([[t.vekil, vekilBlogu(t.vekil, false, no)]]);
  for (const b of t.borclular) if (b.vekil && !vekiller.has(b.vekil)) vekiller.set(b.vekil, vekilBlogu(b.vekil, true, no));
  const alacakliBloklari = alacaklilar.map((a) => tarafBlogu(a, true, vekiller.get(t.vekil)!.id, no));
  const borcluBloklari = t.borclular.map((b) => tarafBlogu(b, false, b.vekil ? vekiller.get(b.vekil)!.id : null, no));
  const taraflar = [...alacakliBloklari, ...borcluBloklari];
  const refler = taraflar.map((x) => `<ref to="taraf" id="${x.id}" />`);

  const kalem = (kod: KalemKodu, tip: string, tutar: number, kodAciklama: string, k?: AlacakKalemi) => [
    `<alacakKalemi ${nit({
      id: `alacakKalemi_${no("kalem")}`, alacakKalemKod: kod, alacakKalemAdi: KALEM_KODLARI[kod].ad,
      alacakKalemTutar: tutar.toFixed(2), alacakKalemIlkTutar: tutar.toFixed(2), alacakKalemTip: tip,
      tutarTur: "PRBRMTL", tutarAdi: "TL-Türk Lirası", sabitTaksitTarihi: "", dovizKurCevrimi: "", akdiFaiz: "",
      alacakKalemKodAciklama: kodAciklama, aciklama: "", alacakKalemKodTuru: KALEM_KODLARI[kod].tur,
    })} >`,
    ...refler.map((r) => `  ${r}`),
    ...(k
      ? [`    <faiz ${nit({
          id: `faiz_${no("faiz")}`, baslangicTarihi: trTarih(k.sonrakiFaizBaslangic ?? t.takipTarihi), bitisTarihi: "",
          // "Diger" faizde UYAP'a giden ornekte ondalik nokta ile yazilmis.
          faizOran: k.faizTuru === "DIGER" ? faizOrani(k, t.takipTarihi).toFixed(2) : faizOrani(k, t.takipTarihi).toFixed(2).replace(".", ","),
          faizTipKod: FAIZ_UYAP[k.faizTuru].kod, faizTipKodAciklama: FAIZ_UYAP[k.faizTuru].ad, faizTutar: "", faizTutarTur: "",
          faizTutarTurAdi: "", faizSureTip: "2",
        })} />`]
      : []),
    `</alacakKalemi>`,
  ];

  const h = takipHesabi(t.kalemler, t.takipTarihi, t.borclular, t.masraf, t.tarife);
  let asilNo = 0;
  // Birden cok cek/senette UYAP'a giden dosyada ilk belge asil kalemiyle birlikte tum faiz ve diger kalemleri tasir.
  const belgeNo = (s: AlacakKalemi) => s.dayanak ?? 0;
  const toplanir = (i: number) => ["CEK", "SENET"].includes(t.dayanaklar[i].tur);
  const hazir = h.satirlar.flatMap((s) => {
    const aile = KOD_AILESI[t.dayanaklar[belgeNo(s)].tur];
    const digerBelge = toplanir(belgeNo(s)) ? 0 : belgeNo(s);
    const tur = s.tur ?? "ASIL";
    if (tur !== "ASIL") return [{ dayanak: digerBelge, grup: 2, ad: "", satirlar: kalem(DIGER_KALEM[tur], aile.tip, s.tutar, s.ad ?? "", faizlidir(s) ? s : undefined) }];
    const ad = s.ad ?? kalemAdi(asilNo++);
    const islemisAd = `${ad}'ın DEĞİŞEN ORANLARDA  İŞLEMİŞ ${FAIZ_UYAP[s.faizTuru].kisa} FAİZİ`;
    const asil = { dayanak: belgeNo(s), grup: 0, ad, satirlar: kalem(aile.asil, aile.tip, s.tutar, ad, faizlidir(s) ? s : undefined) };
    return s.islemisFaiz > 0 ? [asil, { dayanak: digerBelge, grup: 1, ad, satirlar: kalem(aile.faiz, aile.tip, s.islemisFaiz, islemisAd) }] : [asil];
  });
  // Birlestirilen belgede sira: asil kalem, sonra faizler (kalem adina gore), sonra digerleri.
  if (t.dayanaklar.length > 1 && toplanir(0)) hazir.sort((a, b) => a.grup - b.grup || (a.grup === 1 ? a.ad.localeCompare(b.ad, "tr", { numeric: true }) : 0));

  const cekli = t.dayanaklar.some((d) => d.tur === "CEK");
  const mahiyet = t.mahiyetKodu ?? o.mahiyet;
  const metin =
    t.talepMetni?.trim() ||
    talepMetni(h.takipMiktari, t.kalemler, t.takipTarihi, cekli ? CEK_SORUMLULUK : "", t.talepEki?.trim(), t.tahliyeAdresi?.trim());
  const girinti = (satirlar: string[]) => satirlar.map((x) => `      ${x}`);

  return [
    `    <dosya ${nit({
      dosyaTuru: "0", takipTuru: o.takipTuru, takipYolu: o.takipYolu, takipSekli: o.takipSekli,
      alacaklininTalepEttigiHak: metin, aciklama48e9: o.aciklama, aciklama48e5: "", BK84MaddeUygulansin: "E",
      BSMVUygulansin: "H", rehinIpotek15Aciklama: "", KKDFUygulansin: "H", dosyaBelirleyicisi: t.borclular[0] ? tarafAdi(t.borclular[0]) : "",
      dosyaTipi: "Genel İcra Dairesi", ...(mahiyet ? { mahiyetKodu: mahiyet } : {}),
    })} >`,
    ...girinti([...vekiller.values(), ...taraflar].flatMap((x) => x.satirlar)),
    ...t.dayanaklar.flatMap((d, i) =>
      girinti(
        dayanakBlogu(
          d, t,
          hazir.filter((x) => x.dayanak === i).flatMap((x) => x.satirlar),
          t.kalemler.filter((k) => (k.dayanak ?? 0) === i),
          no,
        ),
      ),
    ),
    `    </dosya>`,
  ];
}

/**
 * XML'i uretir (tek dosya ya da toplu). Eksik bilgi varsa hicbir dosya uretmez, hepsini birden soyler.
 * `denetle: false` yalniz gecmis XML'lerle karsilastirma denemesi icindir.
 */
export function uyapXmlUret(takipler: Takip | Takip[], { denetle = true } = {}): string {
  const liste = Array.isArray(takipler) ? takipler : [takipler];
  if (!liste.length) throw new Error("UYAP XML üretilemedi: takip seçilmedi.");
  const eksik = !denetle ? [] : liste.flatMap((t, i) => eksikler(t).map((e) => (liste.length > 1 ? `${i + 1}. dosyada ${e}` : e)));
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

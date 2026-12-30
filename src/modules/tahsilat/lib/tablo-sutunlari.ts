import { sade, tutarOku } from "./oku";

// Tahsilat Tablosu'nun Excel düzenindeki sütunları. Hem ekran hem kayıt işlemi buradan okur.

export type Deger = string | number;
export type SutunTipi = "metin" | "sayi" | "tarih" | "secim" | "hesap";
export type Sutun = { k: string; ad: string; tip: SutunTipi; grup: SutunGrubu; cekirdek?: boolean; basliklar?: RegExp[]; oneri?: boolean };
export type SutunGrubu = "Ödeme" | "Dağılım" | "Prim ve SMM" | "Diğer";
export const GRUPLAR: SutunGrubu[] = ["Ödeme", "Dağılım", "Prim ve SMM", "Diğer"];

const c = (k: string, ad: string, tip: SutunTipi, oneri = false): Sutun => ({ k, ad, tip, grup: "Ödeme", cekirdek: true, oneri });
const e = (grup: SutunGrubu, k: string, ad: string, tip: SutunTipi, ...basliklar: RegExp[]): Sutun => ({ k, ad, tip, grup, basliklar });

// Ek sütunların başlıkları yıllar içinde değişmiş; her sayfada ilk uyan başlık kullanılır.
export const SUTUNLAR: Sutun[] = [
  c("muvekkil", "Müvekkil", "metin", true),
  c("karsiTaraf", "Karşı taraf", "metin", true),
  c("odeyen", "Ödeyen", "metin", true),
  c("dosyaNo", "Dosya no", "metin"),
  c("tutar", "Tutar", "sayi"),
  c("tarih", "Tarih", "tarih"),
  c("kanal", "Kanal", "secim"),
  c("odemeTuru", "Tür", "secim"),
  c("objekt", "Objekt", "secim"),
  c("cari", "Cari", "secim"),
  e("Dağılım", "masraf", "Masraf", "sayi", /^toplam masraf$/, /^masraf tutari$/, /^masraf$/, /^msrf$/),
  e("Dağılım", "tahsilHarci", "Tahsil harcı", "sayi", /^tahsil harci( tutari)?$/, /^tahsil ve cezaevi harci tutari$/, /^harc( tutari)?$/),
  e("Dağılım", "cezaevi", "Cezaevi harcı", "sayi", /^cezaevi harci$/),
  e("Dağılım", "komisyon", "Komisyon", "sayi", /^grup toplami$/, /^komisyon$/),
  e("Dağılım", "vekalet", "Vekalet ücreti", "sayi", /^uc vek( miktari)?$/, /^net tutar$/, /^uv ?2$/, /^31 sutun$/),
  e("Dağılım", "muvOdenecek", "Müvekkile ödenecek", "sayi", /^muv odene(cek|n)( tutar)?$/),
  e("Dağılım", "kasayaIade", "Kasaya iade", "sayi", /^kasaya iade( masraf.*)?$/),
  e("Dağılım", "mahsup", "Borca mahsup", "sayi", /borcu?n?a mahsup/),
  { k: "fark", ad: "Fark", tip: "hesap", grup: "Dağılım" },
  e("Dağılım", "muvTarih", "Müvekkile ödeme tarihi", "metin", /^muv (gidis|od|odendigi) tar(ihi?)?$/, /^muv gonderilmis ise tarihi$/),
  { ...e("Prim ve SMM", "ilgili", "İlgili kişi", "metin", /^ilgili kisi$/, /^prim odenecek kisi$/, /^gorevli personel$/), oneri: true },
  e("Prim ve SMM", "prim", "Prim", "sayi", /^hak edilen prim$/, /^prim (tutari|miktari)$/, /^prim$/),
  e("Prim ve SMM", "primTarihi", "Prim ödeme tarihi", "metin", /^prim (odeme|od) tar(ihi)?$/),
  e("Prim ve SMM", "smm", "SMM", "metin", /^smm$/),
  e("Prim ve SMM", "smmEsas", "SMM'ye esas tutar", "sayi", /^smm ye esas tutar$/, /^smm (tutar|miktari|kesilen)$/),
  e("Prim ve SMM", "durum", "Dosya durumu", "metin", /^dosya durumu?$/, /^dosya kapandi ?mi$/),
  { ...e("Prim ve SMM", "not", "Not", "metin", /^notlar ve ayristirma$/, /^notlar?$/, /^(ayristirma|muhasebe) notlari$/) },
];
export const SUTUN = new Map(SUTUNLAR.map((s) => [s.k, s]));
export const CEKIRDEK = SUTUNLAR.filter((s) => s.cekirdek).map((s) => s.k);
// Fark = Tutar - dağıtılan kalemler. "Kasaya iade" ayrı kalemdir (büronun avansından geri alınan masraf).
export const DAGILIM = ["masraf", "tahsilHarci", "cezaevi", "komisyon", "vekalet", "muvOdenecek", "kasayaIade", "mahsup"];

export const ISARETLER: [string, string][] = [
  ["ISLENDI", "İşlendi"],
  ["ISLENMEDI", "İşlenmedi"],
  ["GEREKMEZ", "Gerekmez"],
];

const baslikSade = (b: string) => sade(b.replace(/[^\p{L}\p{N}]+/gu, " "));
// Satır sırası sütunu tablonun kendi satır numarasını yineler.
const SIRA_NO = /^(sira|sira no|sr no|no|1 sutun)$/;
const DIGER = "x:";

// Bir sayfanın (ayın) başlıklarını sütunlara dağıtır: başlık -> sütun anahtarı (tanınmayan başlık "x:<başlık>").
export function basliklariEsle(basliklar: Iterable<string>, cekirdekMi: (b: string) => boolean): Map<string, string> {
  const hepsi = [...new Set(basliklar)];
  const m = new Map<string, string>();
  for (const s of SUTUNLAR) {
    for (const r of s.basliklar ?? []) {
      const b = hepsi.find((x) => !m.has(x) && r.test(baslikSade(x)));
      if (b) {
        m.set(b, s.k);
        break;
      }
    }
  }
  for (const b of hepsi) if (!m.has(b) && !cekirdekMi(b) && !SIRA_NO.test(baslikSade(b))) m.set(b, DIGER + b);
  return m;
}

export const digerMi = (k: string) => k.startsWith(DIGER);
export const digerSutun = (k: string): Sutun => {
  const ad = k.slice(DIGER.length).replace(/^(\d+)\. sütun$/, "Başlıksız ($1)");
  return { k, ad, tip: "metin", grup: "Diğer" };
};
export const sutunBul = (k: string): Sutun | undefined => SUTUN.get(k) ?? (digerMi(k) && k.length <= 200 ? digerSutun(k) : undefined);

// Google Sheets'ten gelen metni sütunun türüne çevirir.
export function sheetDegeri(s: Sutun, ham: string): Deger {
  return s.tip === "sayi" ? (tutarOku(ham) ?? ham) : ham;
}

export type Mecra = "NAKIT" | "BANKA" | "BELIRSIZ";
export function mecraBul(kanal: string | null): Mecra {
  const s = sade(kanal);
  if (!s) return "BELIRSIZ";
  // "Nakit - Vakıf" gibi kayıtlarda para sonunda bankaya girmiştir; kasada aranmaz.
  if (/vak|qnb|fin|ykb|ypk|yapi ?kredi|garanti|akbank|banka|bankas|halk|ziraat/.test(s)) return "BANKA";
  return /nakit|elden|kasa/.test(s) ? "NAKIT" : "BANKA";
}

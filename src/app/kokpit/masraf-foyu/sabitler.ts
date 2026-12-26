// Masraf turleri ve her turun kendine ozgu dokum onerileri. Oneriler yalniz kisayoldur: kalem adi ve sayisi
// panelde yerinde degistirilir / yenisi eklenir (yapboz ilkesi); kayitli veriye dokunulmaz.
export type IsTuruTanimi = {
  k: string;
  ad: string; // "Duruşma"
  dugme: string; // "Duruşma Masrafı Gir"
  baslik: (tarih: string) => string;
  dosyaEtiketi: string;
  konuEtiketi?: string;
  kalemler: string[];
};

export const IS_TURLERI: IsTuruTanimi[] = [
  { k: "DURUSMA", ad: "Duruşma", dugme: "Duruşma Masrafı Gir", baslik: (t) => `${t} tarihli duruşma katılım masrafı`, dosyaEtiketi: "Mahkeme / esas no", kalemler: ["Yol (yakıt)", "Köprü / otoyol geçişi", "Otopark", "Vestiyer / yemek", "Harç / pul"] },
  { k: "HACIZ", ad: "Haciz", dugme: "Haciz Masrafı Gir", baslik: (t) => `${t} tarihli haciz masrafı`, dosyaEtiketi: "İcra dairesi / esas / talimat no", kalemler: ["Haciz avansı / ücreti", "Yol (yakıt)", "Köprü / otoyol geçişi", "Çilingir", "Yediemin / nakliye", "Yemek"] },
  { k: "SAHA", ad: "Saha görevi", dugme: "Saha Masrafı Gir", baslik: (t) => `${t} tarihli saha görevi masrafı`, dosyaEtiketi: "Dosya bilgisi", konuEtiketi: "İşin konusu (tebligat, tespit, sorgu...)", kalemler: ["Yol (yakıt)", "Köprü / otoyol geçişi", "Otopark", "Yemek", "Sorgu / harç"] },
  { k: "BURO", ad: "Büro", dugme: "Büro Masrafı Gir", baslik: (t) => `${t} tarihli büro masrafı`, dosyaEtiketi: "Dosya bilgisi (varsa)", konuEtiketi: "İşin konusu", kalemler: ["Abonelik", "Büro malzemesi", "Mutfak / ikram"] },
  { k: "DIGER", ad: "Diğer", dugme: "Başka Masraf Gir", baslik: (t) => `${t} tarihli masraf`, dosyaEtiketi: "Dosya bilgisi (varsa)", konuEtiketi: "İşin konusu", kalemler: [] },
];

export const turBul = (k: string | null | undefined) => IS_TURLERI.find((t) => t.k === k);

export const MECRALAR = ["Banka (havale/EFT)", "Nakit", "Kredi kartı", "Büro hesabı", "Diğer"];
export const mecraAdi = (m: string | null) => m || "Mecra belirtilmemiş";

export const GORUNUMLER = [
  { k: "TABLO", ad: "Tablo" },
  { k: "CEP", ad: "Cep Föyü" },
  { k: "IS", ad: "İş Kartları" },
] as const;
export type Gorunum = (typeof GORUNUMLER)[number]["k"];
export const GORUNUM_ANAHTARI = "masraf-foyu-gorunum";
export const ISLEMCI_ANAHTARI = "masraf-foyu-islemci";

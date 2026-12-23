// "Yabancı Kimlik Künyesi" alanları: Word'deki "Müvekkil Bilgileri" sırasıyla, 4 katlanır bölümde.
export type YabanciAnahtar =
  | "kizlikSoyadi" | "yabanciKimlikNo" | "dogumTarihi" | "uyruk"
  | "pasaportSahsiNo" | "pasaportNo" | "pasaportDuzenleme" | "pasaportGecerlilik"
  | "babaAdi" | "anaAdi" | "medeniHal" | "esTcVatandasi"
  | "basvuruNo" | "turkiyeAdresi" | "cepTelefonu";

export type YabanciAlan = { anahtar: YabanciAnahtar; etiket: string; tarih?: boolean; uzun?: boolean };

export const YABANCI_BOLUMLER: { kod: string; baslik: string; alanlar: YabanciAlan[] }[] = [
  {
    kod: "kimlik",
    baslik: "Kimlik",
    alanlar: [
      { anahtar: "kizlikSoyadi", etiket: "Kızlık Soyadı" },
      { anahtar: "yabanciKimlikNo", etiket: "Yabancı kimlik numarası" },
      { anahtar: "dogumTarihi", etiket: "Doğum tarihi", tarih: true },
      { anahtar: "uyruk", etiket: "Uyruğu" },
    ],
  },
  {
    kod: "pasaport",
    baslik: "Pasaport",
    alanlar: [
      { anahtar: "pasaportSahsiNo", etiket: "Pasaport şahsi no" },
      { anahtar: "pasaportNo", etiket: "Pasaport Numarası" },
      { anahtar: "pasaportGecerlilik", etiket: "Pasaport Geçerlilik Tarihi", tarih: true },
      { anahtar: "pasaportDuzenleme", etiket: "Pasaport Düzenleme Tarihi", tarih: true },
    ],
  },
  {
    kod: "aile",
    baslik: "Aile",
    alanlar: [
      { anahtar: "babaAdi", etiket: "Baba Adı" },
      { anahtar: "anaAdi", etiket: "Ana Adı" },
      { anahtar: "medeniHal", etiket: "Medeni Hali" },
      { anahtar: "esTcVatandasi", etiket: "Eş T.C. Vatandaşı" },
    ],
  },
  {
    kod: "basvuru",
    baslik: "Başvuru ve İletişim",
    alanlar: [
      { anahtar: "basvuruNo", etiket: "Başvuru Numarası" },
      { anahtar: "turkiyeAdresi", etiket: "Türkiye’deki adresi", uzun: true },
      { anahtar: "cepTelefonu", etiket: "Cep Telefonu" },
    ],
  },
];

export const YABANCI_ANAHTARLAR: YabanciAnahtar[] = YABANCI_BOLUMLER.flatMap((b) => b.alanlar.map((a) => a.anahtar));
export type YabanciDegerler = Record<YabanciAnahtar, string>;

// gg.aa.yyyy -> Date (gecersizse null)
export function tarihCoz(s: string): Date | null {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(s.trim());
  if (!m) return null;
  const d = new Date(Date.UTC(+m[3], +m[2] - 1, +m[1]));
  return d.getUTCFullYear() === +m[3] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[1] ? d : null;
}

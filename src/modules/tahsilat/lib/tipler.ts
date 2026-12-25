export const ALANLAR = ["tarih", "saat", "gonderen", "aciklama", "tutar", "gelen", "giden", "yon", "referans"] as const;
export type AlanAdi = (typeof ALANLAR)[number];
// Alan -> dosyadaki sütun sırası (0'dan başlar)
export type Esleme = Partial<Record<AlanAdi, number>>;

export const ALAN_ETIKETI: Record<AlanAdi, string> = {
  tarih: "Tarih",
  saat: "Saat",
  gonderen: "Gönderen",
  aciklama: "Açıklama",
  tutar: "Tutar (tek sütunda)",
  gelen: "Gelen para (ayrı sütunda)",
  giden: "Giden para (ayrı sütunda)",
  yon: "Yön (B/A, + / -)",
  referans: "İşlem / dekont no",
};

export type OkunanSatir = {
  // YYYY-AA-GG
  tarih: string;
  saat: string | null;
  tutar: number;
  gonderen: string | null;
  aciklama: string | null;
  referans: string | null;
};

export type OkumaSonucu = {
  gelenler: OkunanSatir[];
  cikanSayisi: number;
  // Tarihi ya da tutarı okunamayan satırlar: sessizce atılmaz, ekranda gösterilir.
  okunamayan: { satir: number; metin: string }[];
  ilkTarih: string | null;
  sonTarih: string | null;
  // Dosyada yön bilgisi yoksa bütün artı tutarlar gelen para sayılır; kullanıcı uyarılır.
  yonBilinmiyor: boolean;
};

export type MevcutKayit = { anahtar: string; dosyaId: string | null; ozet: string };

// bildirimId: bu dosya seçilirse yeni kayıt açılmaz, bekleyen Tahsilat Bildirimi teyit edilir.
export type Aday = { dosyaId: string; neden: string; bildirimId?: string };
export type Oneri = {
  tur: "KESIN" | "ONERI" | "MEVCUT" | "YOK";
  adaylar: Aday[];
  // Göndereni ve tutarı aynı olan bildirim: hangi dosya seçilirse seçilsin o bildirim teyit edilir.
  bildirimId?: string;
  mevcut?: MevcutKayit;
};

export const TAHSILAT_TURLERI = [
  "İcra tahsilatı (maaş)",
  "İcra tahsilatı (haricen)",
  "İcra tahsilatı (icradan)",
  "Masraf ödemesi (müvekkilden)",
  "Avukatlık ücreti (dava)",
  "Avukatlık ücreti (düzenli danışmanlık)",
  "İade (gider avansı)",
  "İade (ihtiyati haciz teminatı)",
  "Değer kaybı",
  "Hasar tazminatı",
  "Kazanç kaybı",
  "Karma sigorta ödemesi",
  "Diğer",
] as const;

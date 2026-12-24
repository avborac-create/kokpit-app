// Otopilot: UYAP "Ödeme İşlemlerim" Excel'inden okunan ve ekranda gösterilen veri tipleri.

export type KalemTuru = "HARC" | "MASRAF" | "DIGER";

export type OtopilotKalem = {
  tur: KalemTuru;
  tutar: number;
  // ISO (UTC); UYAP saati Türkiye saatidir.
  tarih: string;
  vekil: string;
};

export type OtopilotDosya = {
  // birim + dosya no; satırı tanımlar
  anahtar: string;
  birim: string;
  // "2026/2158" (UYAP'taki hâliyle)
  dosyaNo: string;
  dosyaTuru: string;
  davaMi: boolean;
  davaci: string[];
  davali: string[];
  // Taraf bilgisindeki diğer roller (icra dosyaları vb.), yalnız bilgi amaçlı
  digerTaraflar: string[];
  kalemler: OtopilotKalem[];
};

export type KalemDurumu = "YENI" | "ZATEN_ISLENMIS";

export type DosyaKarari =
  | "YENI" // dava kartı açılacak
  | "MEVCUT" // Kokpit'te zaten var, yalnız eksik kalemler eklenecek
  | "DAVA_DEGIL" // icra vb., Otopilot kapsamı dışı
  | "EKSIK"; // okunamadı/eksik bilgi: göreve dönecek

export type MuvekkilKarari = { ad: string; durum: "YENI" | "MEVCUT" | "SECILMELI"; musteriId?: string };

export type PlanKalemi = OtopilotKalem & { durum: KalemDurumu };

export type DosyaPlani = {
  dosya: OtopilotDosya;
  karar: DosyaKarari;
  mevcutDosyaId?: string;
  muvekkil: MuvekkilKarari | null;
  karsiTaraf: string | null;
  kalemler: PlanKalemi[];
  // Ekranda satırın yanında gösterilecek açıklama
  uyarilar: string[];
};

export type OtopilotAyarlari = {
  davaKonusu: string;
};

export const VARSAYILAN_DAVA_KONUSU = "Piyasa/Sektör/Faaliyet Alanına İlişkin Düzenleyici İşlemler";

export const KALEM_ETIKETI: Record<KalemTuru, string> = {
  HARC: "Harç",
  MASRAF: "Masraf",
  DIGER: "Diğer gider",
};

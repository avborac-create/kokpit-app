// Masraf Foyu hesabi. Avans (Avans Defteri) ve harcama (foyler) ayri tutulur; cari mantigi:
//   ustumuzdeki guncel avans = toplam avans - (bu foye kadarki tum foylerin harcamasi)
export type Parasal = { tutar: number | string | { toString(): string }; iptalZamani: Date | null };

export const sayi = (v: number | string | { toString(): string }) => Number(v.toString());
export const toplam = (l: Parasal[]) => l.reduce((a, s) => (s.iptalZamani ? a : a + sayi(s.tutar)), 0);

export const TL = (n: number) => (n < 0 ? "−" : "") + "₺" + Math.abs(n).toLocaleString("tr-TR", { maximumFractionDigits: 2 });

export const AY_ADLARI = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];

export function donemAdi(donem: string, etiket?: string | null) {
  const [y, a] = donem.split("-");
  return `${AY_ADLARI[Number(a) - 1] ?? donem} ${y}${etiket ? ` (${etiket})` : ""}`;
}

export type FoyDurumu = {
  devreden: number; // bu foye devreden avans
  alinan: number; // bu donemde alinan avans
  mevcut: number; // devreden + alinan
  buFoy: number; // bu foyun harcamasi
  bakiye: number; // mevcut - buFoy ( + = elimizde avans, - = buro bize borclu )
  donduruldu: boolean;
};

// Satirin tarihi yoksa aciklamada yazan gun ("08.09.2026 tarihli ...") okunur; o da yoksa null.
export function aciklamadanTarih(aciklama: string) {
  const m = aciklama.match(/\b(\d{1,2})\.(\d{1,2})\.(20\d{2}|\d{2})\b/);
  if (!m || Number(m[1]) > 31 || Number(m[2]) > 12) return null;
  return `${m[3].length === 2 ? "20" + m[3] : m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
}

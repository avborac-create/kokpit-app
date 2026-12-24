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
  avans: number; // toplam alinan avans (acilis dahil)
  onceki: number; // onceki foylerin harcamasi
  buFoy: number; // bu foyun harcamasi
  bakiye: number; // avans - onceki - buFoy ( + = elimizde avans, - = buro bize borclu )
  donduruldu: boolean;
};

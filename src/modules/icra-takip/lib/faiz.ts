// Icra takibinde basit faiz: tutar x oran x gun / 365, oran donemlerine bolunerek.
// Gun sayisi = bitis - baslangic (baslangic gunu sayilmaz, bitis gunu sayilir).

export type FaizTuru = "AVANS" | "YASAL";

/** [donem baslangici (yyyy-aa-gg), yillik oran %] - eskiden yeniye. */
export type FaizDonemi = readonly [string, number];

// Kaynak: UYAP Avukat > Icra Faiz Hesaplama > Faiz Bilgisi (28.12.2026). Yeni donemler buraya eklenir.
export const FAIZ_DONEMLERI: Record<FaizTuru, readonly FaizDonemi[]> = {
  AVANS: [
    ["2005-06-30", 30], ["2005-12-31", 25], ["2006-12-31", 29], ["2007-12-31", 27], ["2009-06-30", 19],
    ["2009-12-31", 16], ["2010-12-31", 15], ["2011-12-31", 17.75], ["2012-12-31", 13.75], ["2013-12-31", 11.75],
    ["2014-12-31", 10.5], ["2016-12-31", 9.75], ["2018-06-30", 19.5], ["2019-12-31", 13.75], ["2020-12-31", 16.75],
    ["2021-12-31", 15.75], ["2022-12-31", 10.75], ["2023-06-30", 16.75], ["2023-12-31", 44.25],
    ["2024-06-30", 51.75], ["2024-12-31", 49.25], ["2025-06-30", 44.25], ["2025-12-31", 39.75],
  ],
  YASAL: [["2006-01-01", 9], ["2024-06-01", 24], ["2026-07-31", 31], ["2027-01-01", 29.4]],
};

/** yyyy-aa-gg tarihini gun numarasina cevirir; gecersiz tarihte hata verir. */
export function gunNo(tarih: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(tarih);
  const ms = m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : NaN;
  if (!m || new Date(ms).toISOString().slice(0, 10) !== tarih) throw new Error(`Geçersiz tarih: ${tarih}`);
  return ms / 86_400_000;
}

export const kurus = (n: number) => Math.round(n * 100 + 1e-7) / 100;

export type FaizDilimi = { bas: string; bit: string; gun: number; oran: number; tutar: number };

export function faizHesapla(
  anapara: number,
  baslangic: string,
  bitis: string,
  turu: FaizTuru,
  donemler: readonly FaizDonemi[] = FAIZ_DONEMLERI[turu],
): { tutar: number; gun: number; dilimler: FaizDilimi[] } {
  const a = gunNo(baslangic);
  const b = gunNo(bitis);
  if (b <= a) return { tutar: 0, gun: 0, dilimler: [] };
  if (a < gunNo(donemler[0][0])) throw new Error(`Faiz oranı tablosu ${donemler[0][0]} tarihinden öncesini kapsamıyor.`);
  const yaz = (n: number) => new Date(n * 86_400_000).toISOString().slice(0, 10);
  const dilimler: FaizDilimi[] = [];
  let toplam = 0;
  donemler.forEach(([d, oran], i) => {
    const x = Math.max(a, gunNo(d));
    const y = Math.min(b, i + 1 < donemler.length ? gunNo(donemler[i + 1][0]) : b);
    if (y <= x) return;
    const tutar = (anapara * oran * (y - x)) / 36_500;
    toplam += tutar;
    dilimler.push({ bas: yaz(x), bit: yaz(y), gun: y - x, oran, tutar: kurus(tutar) });
  });
  return { tutar: kurus(toplam), gun: b - a, dilimler };
}

// Yalnızca GÖRÜNÜM kısaltması: kayıtlı birim adı, arama ve filtre değerleri
// olduğu gibi kalır. Tam ad, kısaltılan yerde ipucu (title) olarak gösterilir.
// Yeni kısaltma eklemek için KISALTMALAR listesine satır eklenir.
const KISALTMALAR: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bMahkemesi\b/gu, "Mah."],
];

export function birimAdiniKisalt(ad: string): string {
  let sonuc = ad;
  for (const [kalip, kisa] of KISALTMALAR) sonuc = sonuc.replace(kalip, kisa);
  return sonuc;
}

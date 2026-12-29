// Yalnızca GÖRÜNÜM kısaltması: kayıtlı birim adı, arama ve filtre değerleri
// olduğu gibi kalır. Tam ad, kısaltılan yerde ipucu (title) olarak gösterilir.
// Yeni kısaltma eklemek için KISALTMALAR listesine satır eklenir.
const KISALTMALAR: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bAğır Ceza Mahkemesi\b/gu, "AĞCM"],
  [/\bAsliye Ceza Mahkemesi\b/gu, "ASCM"],
  [/\bMahkemesi\b/gu, "Mah."],
  // Yalnız ekran: belge/dilekçe, UYAP XML ve dışa aktarımlarda birim adı tam kalır.
  [/(?<![\p{L}])İstanbul Anadolu(?![\p{L}])/gu, "İst. And."],
];

export function birimAdiniKisalt(ad: string): string {
  let sonuc = ad;
  for (const [kalip, kisa] of KISALTMALAR) sonuc = sonuc.replace(kalip, kisa);
  return sonuc;
}

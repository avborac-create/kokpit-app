// Eşitlemede sayfanın eski satırlarını yeni satırlarla eşleştirir. Eşleşen satır kimliğini korur; böylece
// Kokpit'te o satıra yazılan düzeltmeler, Sheet'te araya satır girse de doğru satırda kalır.

export type Kimlik = { muvekkil: string | null; karsiTaraf: string | null; odeyen: string | null; dosyaNo: string | null; tutar: number | null; tarih: string | null };
export type Satir = Kimlik & { satirNo: number };

const ALANLAR = ["muvekkil", "karsiTaraf", "odeyen", "dosyaNo", "tutar", "tarih"] as const;
export const kimlikAl = (s: Kimlik): Kimlik => ({ muvekkil: s.muvekkil, karsiTaraf: s.karsiTaraf, odeyen: s.odeyen, dosyaNo: s.dosyaNo, tutar: s.tutar, tarih: s.tarih });
export const kimlikAnahtari = (s: Kimlik) => JSON.stringify(ALANLAR.map((a) => s[a]));

// Yeni satır sırası -> eski satır sırası
export function satirlariEslestir(eski: Satir[], yeni: Satir[]): Map<number, number> {
  const e = eski.map((s, i) => ({ s, i })).sort((a, b) => a.s.satirNo - b.s.satirNo);
  const y = yeni.map((s, i) => ({ s, i })).sort((a, b) => a.s.satirNo - b.s.satirNo);
  const sonuc = new Map<number, number>();
  const kullanilan = new Set<number>();
  // 1) Hiç değişmemiş satırlar; birebir aynı satırlar birden çoksa sırayla.
  const sirali = new Map<string, typeof e>();
  for (const x of e) {
    const k = kimlikAnahtari(x.s);
    sirali.set(k, [...(sirali.get(k) ?? []), x]);
  }
  for (const x of y) {
    const es = sirali.get(kimlikAnahtari(x.s))?.shift();
    if (es) {
      sonuc.set(x.i, es.i);
      kullanilan.add(es.i);
    }
  }
  // 2) Bir hücresi değişmiş satırlar: en az üç ortak bilgi ya da aynı yerde duran ve çelişmeyen satır.
  let kayma = 0;
  for (const x of y) {
    const es = sonuc.get(x.i);
    if (es !== undefined) {
      kayma = x.s.satirNo - eski[es].satirNo;
      continue;
    }
    let enIyi: { i: number; puan: number } | null = null;
    for (const o of e) {
      if (kullanilan.has(o.i)) continue;
      const dolu = ALANLAR.filter((a) => o.s[a] !== null);
      const ortak = dolu.filter((a) => o.s[a] === x.s[a]).length;
      const ayniYer = o.s.satirNo + kayma === x.s.satirNo || o.s.satirNo === x.s.satirNo;
      if (ortak === 0 || !(ortak >= 3 || (ayniYer && (ortak >= 2 || ortak === dolu.length)))) continue;
      const puan = ortak * 10 + (ayniYer ? 5 : 0) - Math.min(4, Math.abs(o.s.satirNo + kayma - x.s.satirNo) / 10);
      if (!enIyi || puan > enIyi.puan) enIyi = { i: o.i, puan };
    }
    if (enIyi) {
      sonuc.set(x.i, enIyi.i);
      kullanilan.add(enIyi.i);
    }
  }
  return sonuc;
}

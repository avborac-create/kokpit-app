// UYAP "Tahsilat ve Reddiyat Bilgileri" ekranının OCR metninden harç ve avans satırlarını çıkarır.
export type UyapSatiri = { ad: string; tarih: string; odeyen: string; makbuz: string; tutar: number; avansMi: boolean };
export type UyapOkuma = { satirlar: UyapSatiri[]; toplamHarc: number | null };

const sayiya = (s: string) => Number(s.replace(/\./g, "").replace(",", "."));
const PARA = /\d{1,3}(?:\.\d{3})*,\d{2}/g;

export function uyapMetniniCoz(metin: string): UyapOkuma {
  const satirlar: UyapSatiri[] = [];
  let toplamHarc: number | null = null;
  const tumu = metin.split("\n");
  for (let i = 0; i < tumu.length; i++) {
    const s = tumu[i];
    if (/Toplam Har/i.test(s)) {
      const p = (tumu[i + 1] ?? "").match(PARA);
      if (p) toplamHarc = sayiya(p[0]);
    }
    // tarih saat | ödeyen | makbuz no | tutar ...
    const m = /(\d{2}\.\d{2}\.\d{4})\s+\d{1,2}:\d{2}(?::\d{2})?\s+(.*?)\s+(\d{4,})\s+(.*)$/.exec(s);
    if (!m) continue;
    const tutar = m[4].match(PARA)?.[0];
    if (!tutar) continue;
    const once = s.slice(0, m.index).replace(/^.*(Mahkemesi|Dairesi|Müdürlüğü|Savcılığı|Hakimliği)\s*/i, "");
    const ad = once.replace(/^\d{4}\/\d+\s*/, "").replace(/[|_]/g, "").trim() || "UYAP ödemesi";
    const [g, a, y] = m[1].split(".");
    satirlar.push({ ad, tarih: `${y}-${a}-${g}`, odeyen: m[2].replace(/[|_]/g, "").trim(), makbuz: m[3], tutar: sayiya(tutar), avansMi: /avans|teminat/i.test(ad) });
  }
  return { satirlar, toplamHarc };
}

const sade = (s: string) => s.toLocaleUpperCase("tr-TR").replace(/İ/g, "I").replace(/[^A-ZÇĞÖŞÜ ]/g, " ").split(/\s+/).filter(Boolean);

/** Ödeyen, dosyanın müvekkillerinden biri mi (karşı taraf ödemeleri seçili gelmez). */
export function bizimMi(odeyen: string, muvekkiller: string[]): boolean {
  if (/daval[ıi]/i.test(odeyen) && muvekkiller.length === 0) return false;
  const o = new Set(sade(odeyen));
  return muvekkiller.some((m) => {
    const k = sade(m);
    return k.length > 0 && k.every((x) => o.has(x));
  });
}

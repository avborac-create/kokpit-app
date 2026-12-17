import type { NotVerisi } from "./veri";

// Numara kaydedilmez, sıradan hesaplanır: 1, 2, 3 (üst düzey); 1a, 1b (alt not); 1a1, 1a2 (daha derin) ...
// Çift derinlik sayı, tek derinlik harf. Arşivdeki notlar numaralamaya girmez (geri alınınca yerine döner).
export function numaralariHesapla(notlar: NotVerisi[]): { numara: Map<string, string>; derinlik: Map<string, number>; sirali: NotVerisi[] } {
  const cocuklar = new Map<string | null, NotVerisi[]>();
  for (const n of notlar) {
    const a = cocuklar.get(n.ustNotId) ?? [];
    a.push(n);
    cocuklar.set(n.ustNotId, a);
  }
  const numara = new Map<string, string>();
  const derinlik = new Map<string, number>();
  const sirali: NotVerisi[] = [];
  const harf = (i: number) => {
    let s = "";
    let k = i;
    do {
      s = String.fromCharCode(97 + (k % 26)) + s;
      k = Math.floor(k / 26) - 1;
    } while (k >= 0);
    return s;
  };
  const yuru = (ust: string | null, onek: string, d: number) => {
    let sayac = 0;
    for (const n of cocuklar.get(ust) ?? []) {
      derinlik.set(n.id, d);
      sirali.push(n);
      if (n.arsivde) {
        numara.set(n.id, "");
        yuru(n.id, onek, d + 1);
        continue;
      }
      const no = onek + (d % 2 === 0 ? String(sayac + 1) : harf(sayac));
      sayac++;
      numara.set(n.id, no);
      yuru(n.id, no, d + 1);
    }
  };
  yuru(null, "", 0);
  return { numara, derinlik, sirali };
}

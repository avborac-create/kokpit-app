// Açılış paketi: sunucu ve ekran ortak tipleri.
export type TebligatYolu = "PTT" | "UETS" | "BELLI";

export type AcilisKalemi = {
  ad: string;
  turKod: string; // masraf_turu kodu
  tutar: number;
  uyap: number | null;
  posta: boolean; // borçlu başına tebligat gideri
  borclu: string | null;
};

export type AcilisSatiri = AcilisKalemi & {
  masrafId: string;
  yol: TebligatYolu | null;
  // gercek: e-tebligat ücreti; fark: artan; avansa: avans hesabına aktarılan (ödenmemişse 0, borçtan düşer)
  reg: { gercek: number; fark: number; avansa: number; hareketIdleri: string[] } | null;
};

export const yuvarla = (n: number) => Math.round(n * 100) / 100;

export const TL = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " TL";

export const E_TEBLIGAT_UCRETI = 23.7;

// Ilamsiz takipte takip miktari, acilis masraflari ve karsi vekalet ucreti.
// Tutarlar parametredir: harclar her yil, tarife her Kasim'da degisir.

import { faizHesapla, kurus, type FaizTuru } from "./faiz";

export type AlacakKalemi = {
  tutar: number;
  /** DIGER: oran sozlesme vb. kaynaktan elle girilir. */
  faizTuru: FaizTuru | "DIGER";
  faizOrani?: number;
  /** Takipten sonra faiz istenmeyen kalem. */
  faizsiz?: boolean;
  /** Takip sonrasi faiz baslangici takip tarihinden farkliysa. */
  sonrakiFaizBaslangic?: string;
  /** Kalemin bagli oldugu dayanagin sirasi (0'dan). */
  dayanak?: number;
  /** yyyy-aa-gg. Bos ise takip oncesi faiz istenmez. */
  faizBaslangic?: string;
  /** Kullanici islemis faizi elle duzelttiyse. */
  islemisFaizElle?: number;
  belgeTarihi?: string;
  belgeNo?: string;
  /** Kambiyo kalem turu; bos ise asil alacak. */
  tur?: "ASIL" | "CEK_TAZMINATI" | "YARGILAMA_GIDERI" | "MASRAF" | "VEKALET" | "KOMISYON" | "PROTESTO";
  /** Kalemin gorunen adi (ornek: "%10 ÇEK TAZMİNATI", "İLAM VEKALET ÜCRETİ"). */
  ad?: string;
  /** Takip miktarina girer ama pesin harc matrahina girmez (ihtiyati haciz masrafi ve vekil ucreti). */
  pesinHarcDisi?: boolean;
};

export type MasrafParametreleri = {
  basvurmaHarci: number;
  vekaletHarci: number;
  baroPulu: number;
  pesinHarcOrani: number;
  postaPulu: number;
  eTebligat: number;
};

// Kaynak: Objekt Bolum Parametreleri (25.12.2026, kullanici teyidi).
export const MASRAF_2026: MasrafParametreleri = {
  basvurmaHarci: 732,
  vekaletHarci: 104,
  baroPulu: 164,
  pesinHarcOrani: 0.005,
  postaPulu: 300,
  eTebligat: 23.7,
};

export type Tarife = { maktu: number; maktuSiniri: number; dilimler: readonly (readonly [number, number])[] };

// AAUT, RG 03.11.2026/33419 (Objekt tarife no 34).
export const TARIFE_2026_2027: Tarife = {
  maktu: 12500,
  maktuSiniri: 78125,
  dilimler: [
    [800000, 16], [800000, 15], [1600000, 14], [1600000, 13], [2400000, 11],
    [3200000, 8], [4000000, 5], [4800000, 3], [5600000, 2], [Infinity, 1],
  ],
};

/** m.11/1: sinira kadar maktu (takip miktarini gecemez), ustunde nispi. m.11/4: suresinde odemede 3/4. */
export function vekaletUcreti(takipMiktari: number, tarife: Tarife = TARIFE_2026_2027, suresindeOdendi = false): number {
  let ucret = 0;
  if (takipMiktari <= tarife.maktuSiniri) ucret = tarife.maktu;
  else {
    let kalan = takipMiktari;
    for (const [genislik, yuzde] of tarife.dilimler) {
      const pay = Math.min(kalan, genislik);
      ucret += (pay * yuzde) / 100;
      kalan -= pay;
      if (kalan <= 0) break;
    }
    ucret = Math.max(ucret, tarife.maktu);
  }
  if (suresindeOdendi) ucret *= 0.75;
  return kurus(Math.min(ucret, takipMiktari));
}

export function takipHesabi(
  kalemler: AlacakKalemi[],
  takipTarihi: string,
  borclular: { eTebligat?: boolean }[],
  masraf: MasrafParametreleri = MASRAF_2026,
  tarife: Tarife = TARIFE_2026_2027,
) {
  const satirlar = kalemler.map((k) => {
    const hesap = k.faizBaslangic && k.faizTuru !== "DIGER" ? faizHesapla(k.tutar, k.faizBaslangic, takipTarihi, k.faizTuru) : null;
    return { ...k, islemisFaiz: k.islemisFaizElle ?? hesap?.tutar ?? 0, gun: hesap?.gun ?? 0 };
  });
  const asil = kurus(satirlar.reduce((t, s) => t + s.tutar, 0));
  const islemisFaiz = kurus(satirlar.reduce((t, s) => t + s.islemisFaiz, 0));
  const takipMiktari = kurus(asil + islemisFaiz);
  const harcDisi = satirlar.reduce((t, s) => t + (s.pesinHarcDisi ? s.tutar + s.islemisFaiz : 0), 0);
  const pesinHarc = kurus((takipMiktari - harcDisi) * masraf.pesinHarcOrani);
  const posta = kurus(borclular.reduce((t, b) => t + (b.eTebligat ? masraf.eTebligat : masraf.postaPulu), 0));
  const acilisMasrafi = kurus(masraf.basvurmaHarci + masraf.vekaletHarci + masraf.baroPulu + pesinHarc + posta);
  return { satirlar, asil, islemisFaiz, takipMiktari, pesinHarc, posta, acilisMasrafi, vekaletUcreti: vekaletUcreti(takipMiktari, tarife) };
}

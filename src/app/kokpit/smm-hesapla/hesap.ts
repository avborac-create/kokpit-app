// SMM Hesapla: serbest meslek makbuzu (SMM) için KDV, stopaj, KDV tevkifatı ve net ücret hesabı.
// Büronun "SMM Hesap Tablosu"ndaki formüllerin birebir karşılığıdır. Tüm tutarlar kuruş (tam sayı) olarak tutulur.
export type SmmKalem = { ad: string; kurus: number };
export type SmmOranlar = { kdv: number; tevkifat: number; stopaj: number };

export const VARSAYILAN_ORANLAR: SmmOranlar = { kdv: 20, tevkifat: 50, stopaj: 20 };
export const VARSAYILAN_KALEMLER: string[] = ["İlam vekalet", "İcra vekalet"];

export type SmmSonuc = {
  makbuzaEsas: number; // makbuza esas tutar (KDV dahil toplam)
  kdvHaric: number;
  kdv: number;
  stopaj: number;
  tevkifat: number;
  icrayaEksik: number; // stopaj + KDV tevkifatı: icra dosyasına eksik ödenecek kısım
  net: number; // bizim hesaba geçecek net vekalet ücreti
};

const yuvarla = (x: number) => Math.round(x);

export function smmHesapla(kalemler: SmmKalem[], o: SmmOranlar): SmmSonuc {
  const makbuzaEsas = kalemler.reduce((t, k) => t + (k.kurus || 0), 0);
  const kdvHaric = yuvarla((makbuzaEsas * 100) / (100 + o.kdv));
  const kdv = yuvarla((kdvHaric * o.kdv) / 100);
  const stopaj = yuvarla((kdvHaric * o.stopaj) / 100);
  const tevkifat = yuvarla((kdv * o.tevkifat) / 100);
  return { makbuzaEsas, kdvHaric, kdv, stopaj, tevkifat, icrayaEksik: stopaj + tevkifat, net: makbuzaEsas - stopaj - tevkifat };
}

export const tl = (kurus: number) => (kurus / 100).toLocaleString("tr-TR", { style: "currency", currency: "TRY" });

// "21.418,09" ya da "21418.09" gibi girişi kuruşa çevirir; anlaşılmazsa null.
export function kurusaCevir(metin: string): number | null {
  const t = metin.replace(/[₺\s]/g, "");
  if (!t) return 0;
  const s = t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : /^\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, "") : t;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : null;
}

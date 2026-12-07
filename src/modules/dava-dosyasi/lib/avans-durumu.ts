// Avans bakiyesi tek kurala gore gosterilir: avansta duran para, henuz mahsup edilmemis harcamayi
// karsiliyorsa ARTI; yetmiyorsa EKSI (muvekkil bize borclu). Yalniz gosterim: kayit degistirmez,
// mahsup / virman yapilirken aktarilabilir tutar yine avansta fiilen duran paradir.
type Hesap = { ad: string; grup: string; paraHesabiMi: boolean; tutulanHesapMi: boolean; bakiye: number };

const yuvarla = (n: number) => Math.round(n * 100) / 100 + 0;

export function avansDurumu(hesaplar: Hesap[]) {
  const cariler = hesaplar.filter((h) => h.grup === "MUVEKKIL" && !h.paraHesabiMi && !h.tutulanHesapMi);
  // Borclandirici carilerde kayitli bakiye = borc - alacak; avansta duran para bunun tersi.
  const avansta = yuvarla(-cariler.filter((h) => /avans/i.test(h.ad)).reduce((t, h) => t + h.bakiye, 0));
  const bekleyenHarcama = yuvarla(cariler.filter((h) => /harcama/i.test(h.ad)).reduce((t, h) => t + Math.max(0, h.bakiye), 0));
  return { avansta, bekleyenHarcama, durum: yuvarla(avansta - bekleyenHarcama) };
}

// Avans hesabinda iki ayri sey vardir: muvekkilden ISTENEN avans ve avansta fiilen DURAN para.
// Talep, parasi gelince kapanir; o paradan sonradan harcama yapilmasi talebi yeniden acmaz.
//  giris   : avansa para girdi            talep : muvekkilden avans istendi (elle yazilan borc)
//  harcama : avanstan masrafa/adliyeye    cikis : avanstan baska yere (vekalet, iade, baska dosya)
export type AvansOlayi = { tur: "giris" | "talep" | "harcama" | "cikis"; tutar: number };

const yuvarla = (n: number) => Math.round(n * 100) / 100 + 0;

// Her olaydan sonraki durum. bakiye cari yonundedir: ARTI = muvekkil borclu, EKSI = parasi bizde.
export function avansAkisi(olaylar: AvansOlayi[]) {
  let duran = 0; // avanstaki fiili para
  let acik = 0; // parasi henuz gelmemis talep
  let serbest = 0; // duran paranin hicbir talebe sayilmamis kismi
  return olaylar.map(({ tur, tutar }) => {
    if (tur === "talep") acik += tutar;
    else if (tur === "giris") {
      const kapanan = Math.min(acik, tutar);
      acik -= kapanan;
      serbest += tutar - kapanan;
      duran += tutar;
    } else {
      const serbestten = Math.min(serbest, tutar);
      serbest -= serbestten;
      // Eldeki para dosya masrafina gittiyse bekleyen talebi o kadar karsilamis olur.
      if (tur === "harcama") acik -= Math.min(acik, serbestten);
      duran -= tutar;
    }
    const istenecek = yuvarla(Math.max(0, acik - serbest));
    return { bakiye: istenecek > 0 ? istenecek : yuvarla(-duran), avansta: yuvarla(Math.max(0, duran)) };
  });
}

// Avanstan cikan paranin gittigi hesap masraf sayilir mi (harcama, harc, adliyeye yatirilan)?
export function masrafHesabiSayilir(h: { ad: string; masrafHesabiMi: boolean; tutulanHesapMi: boolean; iadeHesabiMi: boolean; grup: string }) {
  return h.masrafHesabiMi || /harcama|har[cç]/i.test(h.ad) || (h.grup === "ADLIYE" && h.tutulanHesapMi && !h.iadeHesabiMi);
}

// Baska hesaba aktarilabilecek tutar: avansta fiilen duran para; diger hesaplarda fazla odeme / orada duran tutar.
export function aktarilabilirTutar(o: { bakiye: number; avansta?: number } | undefined, tutulan: boolean) {
  if (!o) return 0;
  return yuvarla(Math.max(0, o.avansta ?? (tutulan ? o.bakiye : -o.bakiye)));
}

// Gosterim: Avans bakiyesi yalnizca Avans'a virman/mahsupla giren paradan olusur; hicbir zaman EKSI olmaz.
// Mahsup bekleyen harcama (105) ayri bilgi olarak kalir, avansi eksiye dusurmez; eksi bakiye Harcama
// ve Akdi Vekalet hesaplarinda gorunur.
type Hesap = { ad: string; grup: string; paraHesabiMi: boolean; tutulanHesapMi: boolean; bakiye: number; avansta?: number };

export function avansDurumu(hesaplar: Hesap[]) {
  const cariler = hesaplar.filter((h) => h.grup === "MUVEKKIL" && !h.paraHesabiMi && !h.tutulanHesapMi);
  const avanslar = cariler.filter((h) => /avans/i.test(h.ad));
  const avansta = yuvarla(avanslar.reduce((t, h) => t + aktarilabilirTutar(h, false), 0));
  const bekleyenHarcama = yuvarla(cariler.filter((h) => /harcama/i.test(h.ad)).reduce((t, h) => t + Math.max(0, h.bakiye), 0));
  return { avansta, bekleyenHarcama, durum: avansta };
}

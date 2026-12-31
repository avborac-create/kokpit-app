import { prisma } from "@/core/db/prisma";
import { adiVarMi, tahsilatKayitlari } from "@/modules/tahsilat/lib/kayitlar";

export type KasaSatiri = {
  id: string;
  tur: "TAHSILAT" | "ELLE" | "SAYIM";
  tarih: string; // YYYY-AA-GG
  yon: "GIRIS" | "CIKIS";
  tutar: number;
  aciklama: string;
  kodNo: number | null;
  kodAd: string;
  personelId: string | null;
  kodId: string | null;
  belge: string | null;
  ham: string;
  gecmis: { t: string; kim: string; ne: string }[];
  // Elle eklenmiş, hesaba işlenmemiş nakit tahsilat
  tahsilat: { hesapId: string; gonderen: string | null; aciklama: string | null } | null;
  bakiye: number;
};

const kurus = (n: number) => Math.round(n * 100) / 100;

// Nakit Kasa = Tahsilat Tablosu'ndaki nakit girişler + elle girilen giriş/çıkışlar + kasa sayımları.
// Nakit tahsilat kopyalanmaz, her açılışta tablodan okunur. Sayım bakiyeyi sayılan tutara getirir.
// Yalnız Sheet'te olan nakit, ilk sayımdan sonraki günler için kasaya katılır: daha eski yılların nakdi
// çoktan harcanmış ya da bankaya yatmıştır.
export async function kasaSatirlari(): Promise<KasaSatiri[]> {
  const [tahsilatlar, elle, sayimlar, kisiler] = await Promise.all([
    tahsilatKayitlari(),
    prisma.kasaHareketi.findMany({ where: { iptalZamani: null }, include: { kod: true } }),
    prisma.kasaSayimi.findMany({ where: { iptalZamani: null } }),
    prisma.kullanici.findMany({ select: { id: true, adSoyad: true } }),
  ]);
  const ad = new Map(kisiler.map((x) => [x.id, x.adSoyad]));
  const gunu = (d: Date) => d.toISOString().slice(0, 10);
  const ilkSayim = sayimlar.map((s) => gunu(s.tarih)).sort()[0];
  type Ham = Omit<KasaSatiri, "bakiye"> & { sira: number; sayilan?: number };
  const ham: Ham[] = [];
  for (const k of tahsilatlar) {
    if (k.mecra !== "NAKIT" || !k.tarih || k.tutar === null || !adiVarMi(k)) continue;
    if (k.kaynak === "SHEET" && !k.kokpitteDe && !(ilkSayim && k.tarih > ilkSayim)) continue;
    ham.push({
      id: k.id,
      tur: "TAHSILAT",
      tarih: k.tarih,
      yon: k.tutar < 0 ? "CIKIS" : "GIRIS",
      tutar: Math.abs(k.tutar),
      aciklama: [...new Set([k.muvekkil, k.odeyen ?? k.karsiTaraf, k.dosyaNo].filter(Boolean))].join(" · "),
      kodNo: 1,
      kodAd: "Nakit tahsilat",
      personelId: null,
      kodId: null,
      belge: null,
      ham: "",
      gecmis: [],
      tahsilat: k.elle ? { hesapId: k.elle.hesapId, gonderen: k.odeyen === k.elle.aciklama ? null : k.odeyen, aciklama: k.elle.aciklama } : null,
      sira: k.kaynak === "SHEET" ? k.satirNo : k.sira,
    });
  }
  for (const h of elle) {
    ham.push({
      id: h.id,
      tur: "ELLE",
      tarih: gunu(h.tarih),
      yon: h.yon,
      tutar: Number(h.tutar),
      aciklama: [h.personelId ? (ad.get(h.personelId) ?? "Personel") : null, h.aciklama].filter(Boolean).join(" · "),
      kodNo: h.kod.no,
      kodAd: h.kod.ad,
      personelId: h.personelId,
      kodId: h.kodId,
      belge: h.belge,
      ham: h.aciklama ?? "",
      gecmis: Array.isArray(h.gecmis) ? (h.gecmis as KasaSatiri["gecmis"]) : [],
      tahsilat: null,
      sira: h.olusturmaTarihi.getTime(),
    });
  }
  for (const s of sayimlar) {
    ham.push({ id: `sy:${s.id}`, tur: "SAYIM", tarih: gunu(s.tarih), yon: "GIRIS", tutar: 0, aciklama: s.aciklama ?? "", kodNo: null, kodAd: "Kasa sayımı", personelId: null, kodId: null, belge: null, ham: "", gecmis: [], tahsilat: null, sira: s.olusturmaTarihi.getTime(), sayilan: Number(s.sayilan) });
  }
  ham.sort((a, b) => a.tarih.localeCompare(b.tarih) || a.sira - b.sira);
  let b = 0;
  return ham.map(({ sira, sayilan, ...s }) => {
    void sira;
    if (sayilan !== undefined) {
      const fark = kurus(sayilan - b);
      b = sayilan;
      return { ...s, yon: fark < 0 ? "CIKIS" : "GIRIS", tutar: Math.abs(fark), bakiye: b };
    }
    b = kurus(b + (s.yon === "GIRIS" ? s.tutar : -s.tutar));
    return { ...s, bakiye: b };
  });
}

export async function kasaOzeti() {
  const satirlar = await kasaSatirlari();
  return { bakiye: satirlar.at(-1)?.bakiye ?? 0, sayimVar: satirlar.some((s) => s.tur === "SAYIM") };
}

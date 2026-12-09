import { prisma } from "@/core/db/prisma";
import { bakiyeHesapla, kazanilanYillikHak, GUN, type Bakiye } from "./hesap";

const bugunMetni = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });

// Bir kisinin yillik izin bakiyesi: kazanilan (kidemden) + elle duzeltme - onayli yillik izinler.
export async function bakiyeleriGetir(kullaniciIdleri: string[]): Promise<Map<string, Bakiye & { iseGiris: string | null }>> {
  const bugun = bugunMetni();
  const [kisiler, duzeltmeler, talepler] = await Promise.all([
    prisma.kullanici.findMany({ where: { id: { in: kullaniciIdleri } }, select: { id: true, iseGirisTarihi: true } }),
    prisma.izinHakDuzeltmesi.findMany({ where: { kullaniciId: { in: kullaniciIdleri }, iptalEdildi: false }, select: { kullaniciId: true, gun: true } }),
    prisma.izinTalebi.findMany({
      where: { kullaniciId: { in: kullaniciIdleri }, tur: "YILLIK", durum: { in: ["ONAYLANDI", "BEKLIYOR"] } },
      select: { kullaniciId: true, durum: true, gunSayisi: true },
    }),
  ]);
  const sonuc = new Map<string, Bakiye & { iseGiris: string | null }>();
  for (const k of kisiler) {
    const iseGiris = k.iseGirisTarihi ? k.iseGirisTarihi.toISOString().slice(0, 10) : null;
    const duzeltme = duzeltmeler.filter((d) => d.kullaniciId === k.id).reduce((a, d) => a + Number(d.gun), 0);
    const onayli = talepler.filter((t) => t.kullaniciId === k.id && t.durum === "ONAYLANDI").reduce((a, t) => a + Number(t.gunSayisi), 0);
    const bekleyen = talepler.filter((t) => t.kullaniciId === k.id && t.durum === "BEKLIYOR").reduce((a, t) => a + Number(t.gunSayisi), 0);
    sonuc.set(k.id, { ...bakiyeHesapla({ kazanilan: kazanilanYillikHak(iseGiris, bugun), duzeltme, kullanilan: onayli, bekleyen }), iseGiris });
  }
  return sonuc;
}

const ZONE = "Europe/Istanbul";
const gunFormati = new Intl.DateTimeFormat("sv-SE", { timeZone: ZONE });
const saatFormati = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", minute: "2-digit", hour12: false });
const trGun = (g: string) => g.split("-").reverse().join(".");

export type CakismaIstegi = { anahtar: string; kullaniciId: string; baslangic: string; bitis: string };

// Izin araliginda, o kisinin sorumlu oldugu dosyalarda ya da takvimde kendisine atanmis durusma var mi.
// Toplu sorgu: tum araliklar tek seferde cekilir, bellekte eslestirilir. Donus: anahtar -> "gg.aa.yyyy SS:DD birim dosyaNo" listesi.
export async function durusmaCakismalari(istekler: CakismaIstegi[]): Promise<Map<string, string[]>> {
  const sonuc = new Map<string, string[]>();
  if (istekler.length === 0) return sonuc;
  const idler = [...new Set(istekler.map((i) => i.kullaniciId))];
  const enErken = istekler.reduce((a, i) => (i.baslangic < a ? i.baslangic : a), istekler[0].baslangic);
  const enGec = istekler.reduce((a, i) => (i.bitis > a ? i.bitis : a), istekler[0].bitis);
  const aralikBas = new Date(`${enErken}T00:00:00+03:00`);
  const aralikSon = new Date(new Date(`${enGec}T00:00:00+03:00`).getTime() + GUN);
  const [davalar, takvim] = await Promise.all([
    prisma.davaDosyasi.findMany({
      where: { sorumluAvukatId: { in: idler }, durusmaTarihi: { gte: aralikBas, lt: aralikSon } },
      select: { sorumluAvukatId: true, durusmaTarihi: true, birimAdi: true, dosyaNo: true },
    }),
    prisma.takvimOgesi.findMany({
      where: { tur: "DURUSMA", sorumluId: { in: idler }, tarih: { gte: new Date(enErken), lte: new Date(enGec) } },
      select: { sorumluId: true, tarih: true, saat: true, baslik: true },
    }),
  ]);
  for (const i of istekler) {
    const satirlar: string[] = [];
    for (const d of davalar) {
      if (d.sorumluAvukatId !== i.kullaniciId || !d.durusmaTarihi) continue;
      const g = gunFormati.format(d.durusmaTarihi);
      if (g < i.baslangic || g > i.bitis) continue;
      const saat = saatFormati.format(d.durusmaTarihi);
      satirlar.push(`${trGun(g)}${saat === "00:00" ? "" : ` ${saat}`} ${[d.birimAdi, d.dosyaNo].filter(Boolean).join(" ")}`.trim());
    }
    for (const t of takvim) {
      if (t.sorumluId !== i.kullaniciId) continue;
      const g = t.tarih.toISOString().slice(0, 10);
      if (g < i.baslangic || g > i.bitis) continue;
      satirlar.push(`${trGun(g)}${t.saat ? ` ${t.saat}` : ""} ${t.baslik}`.trim());
    }
    if (satirlar.length) sonuc.set(i.anahtar, satirlar);
  }
  return sonuc;
}

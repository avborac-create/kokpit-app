import { prisma } from "@/core/db/prisma";
import { bakiyeHesapla, kazanilanYillikHak, type Bakiye } from "./hesap";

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

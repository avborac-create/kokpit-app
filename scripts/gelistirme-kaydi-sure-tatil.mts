// @ts-nocheck - yerel betik: _istemci.mts depoda yok, yayin derlemesinde denetlenmez (tsx ile calisir)
import { prisma } from "./_istemci.mts";

// Kullanim: npx tsx scripts/gelistirme-kaydi-sure-tatil.mts [YAYINDA]
const baslik = "Süre sonu hafta sonu / resmî tatile gelirse ilk iş gününe uzasın";
const yayinda = process.argv[2] === "YAYINDA";
const iz = { t: new Date().toISOString(), kim: "Claude", ozet: yayinda ? "Yayına alındı" : "Bu sohbetten kaydedildi" };
const durum = { akis: yayinda ? ("YAYINDA" as const) : ("YAPILIYOR" as const), yayinTarihi: yayinda ? new Date() : null };

const mevcut = await prisma.gelistirme.findFirst({ where: { baslik } });
if (mevcut) {
  const gecmis = Array.isArray(mevcut.gecmis) ? mevcut.gecmis : [];
  await prisma.gelistirme.update({ where: { id: mevcut.id }, data: { ...durum, gecmis: [...gecmis, iz] as never } });
} else {
  await prisma.gelistirme.create({
    data: {
      baslik,
      modul: "Süreler",
      aciklama: "İhtar cevap süresi, tebligat son tarihi ve süreli görevlerde son gün tatile rastlarsa izleyen ilk iş günü sayılır; süre dolunca ihtar akışında yeşil uyarı yanar.",
      olgunluk: "BETA",
      ...durum,
      gecmis: [iz],
    },
  });
}
console.log("Kaydedildi:", baslik, durum.akis);

// Salt okuma: eski hesapla tatile denk gelmis, hala acik tebligat son tarihleri.
const { tatilAdi } = await import("../src/core/tarih/is-gunu");
const kayitlar = await prisma.dosyaTebligati.findMany({ where: { sonTarih: { gte: new Date(Date.now() - 7 * 86400000) } }, select: { sonTarih: true, durum: true } });
console.log("Acik tebligat:", kayitlar.length, "tatile denk gelen:", kayitlar.filter((k) => k.durum !== "GECERSIZ" && tatilAdi(k.sonTarih!.toISOString().slice(0, 10))).length);
await prisma.$disconnect();

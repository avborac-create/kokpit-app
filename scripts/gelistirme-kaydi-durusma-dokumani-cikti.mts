// @ts-ignore - .mts uzantili ortak istemci (tsx ile calisir)
import { prisma } from "./_istemci.mts";

// Kullanim: npx tsx scripts/gelistirme-kaydi-durusma-dokumani-cikti.mts [YAPILIYOR|TEST|YAYINDA]
const baslik = "Duruşma dokümanı: PDF ve Word çıktısı";
const akis = (process.argv[2] ?? "TALEP") as "TALEP" | "PLANLANDI" | "YAPILIYOR" | "TEST" | "YAYINDA";
const iz = { t: new Date().toISOString(), kim: "Claude", ozet: `Durum: ${akis}` };
const mevcut = await prisma.gelistirme.findFirst({ where: { baslik } });
if (mevcut) {
  const gecmis = Array.isArray(mevcut.gecmis) ? mevcut.gecmis : [];
  await prisma.gelistirme.update({ where: { id: mevcut.id }, data: { akis, gecmis: [...gecmis, iz] as never } });
} else {
  await prisma.gelistirme.create({
    data: {
      baslik,
      modul: "CMK Dosyaları",
      aciklama: "Duruşma dokümanını seçilen başlıklarla PDF veya Word (.docx) olarak indirme. Gizli silahlar varsayılan olarak dışarıda kalır; tanık soruları tablo olarak çıkar.",
      akis,
      olgunluk: "PROTOTIP",
      gecmis: [iz] as never,
    },
  });
}
console.log("Kaydedildi:", baslik, akis);
await prisma.$disconnect();

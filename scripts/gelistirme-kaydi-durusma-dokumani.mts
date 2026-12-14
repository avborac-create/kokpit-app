// @ts-ignore - .mts uzantili ortak istemci (tsx ile calisir)
import { prisma } from "./_istemci.mts";

// Kullanim: npx tsx scripts/gelistirme-kaydi-hizli-durusma-evrak.mts [YAPILIYOR|TEST|YAYINDA]
const baslik = "Duruşma dokümanı (esnek başlıklı, Word benzeri)";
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
      aciklama: "Dosya içinde duruşmaya hazırlık dokümanı: sabit ana başlıklar (Beyanlar, Gizli silahlar) + kullanıcının istediği kadar eklediği başlıklar; kısmi Word gibi biçimlendirme. Prototip paneliyle tasarım seçilecek.",
      akis,
      olgunluk: "PROTOTIP",
      gecmis: [iz] as never,
    },
  });
}
console.log("Kaydedildi:", baslik, akis);
await prisma.$disconnect();

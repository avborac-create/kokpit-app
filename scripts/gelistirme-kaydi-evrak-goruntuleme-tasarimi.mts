// @ts-ignore - .mts uzantili ortak istemci (tsx ile calisir)
import { prisma } from "./_istemci.mts";

// Kullanim: npx tsx scripts/gelistirme-kaydi-evrak-goruntuleme-tasarimi.mts [YAPILIYOR|TEST|YAYINDA]
const baslik = "Evrak görüntüleme yeniden tasarımı (mobil + bilgisayar)";
const akis = (process.argv[2] ?? "YAPILIYOR") as "YAPILIYOR" | "TEST" | "YAYINDA";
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
      aciklama: "Mevcut evrak ekranı mobilde ve bilgisayarda beğenilmiyor. Apple HIG, Fluent 2, Material 3 ve Liquid Glass esinli 3 tasarım önizlemesi yan panelde; kullanıcı seçecek, sonra uygulanacak.",
      akis,
      olgunluk: "PROTOTIP",
      gecmis: [iz] as never,
    },
  });
}
console.log("Kaydedildi:", baslik, akis);
await prisma.$disconnect();

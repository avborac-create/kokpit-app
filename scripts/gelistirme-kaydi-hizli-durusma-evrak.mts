// @ts-ignore - .mts uzantili ortak istemci (tsx ile calisir)
import { prisma } from "./_istemci.mts";

// Kullanim: npx tsx scripts/gelistirme-kaydi-hizli-durusma-evrak.mts [YAPILIYOR|TEST|YAYINDA]
const baslik = "Duruşmalı dosyaların evraklarına hızlı erişim";
const akis = (process.argv[2] ?? "TALEP") as "TALEP" | "YAPILIYOR" | "TEST" | "YAYINDA";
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
      aciklama: "Duruşması olan dosyaların evraklarını hızlıca görüntüleme ya da dosyaya hızlıca gidebilme yöntemi; görsel seçenekler panelde kullanıcıya sunulacak.",
      akis,
      olgunluk: "PROTOTIP",
      gecmis: [iz] as never,
    },
  });
}
console.log("Kaydedildi:", baslik, akis);
await prisma.$disconnect();

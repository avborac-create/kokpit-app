// @ts-ignore - .mts uzantili ortak istemci (tsx ile calisir)
import { prisma } from "./_istemci.mts";

// Kullanim: npx tsx scripts/gelistirme-kaydi-evrak-gruplama.mts [YAPILIYOR|TEST|YAYINDA]
const baslik = "Evrak listesi katlama + evrensel standart araştırması (soru paneli)";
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
      aciklama: "Evrak listesinin kolay katlanabilir olması; diğer firmaların (Apple, Microsoft, Google, Box, Dropbox, UYAP Odak vb.) evrak görüntüleme çözümlerinin araştırılması; etkileşimli soru paneliyle kullanıcıdan tercih alınması.",
      akis,
      olgunluk: "PROTOTIP",
      gecmis: [iz] as never,
    },
  });
}
console.log("Kaydedildi:", baslik, akis);
await prisma.$disconnect();

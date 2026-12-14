// @ts-ignore - .mts uzantili ortak istemci (tsx ile calisir)
import { prisma } from "./_istemci.mts";

// Kullanim: npx tsx scripts/gelistirme-kaydi-evrak-gruplama.mts [YAPILIYOR|TEST|YAYINDA]
const baslik = "Evrak görünümü: gruplama (tür/kaynak/yıl) ve sıralama menüleri";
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
      aciklama: "UYAP Odak benzeri evrak tasnifi: arama kutusunun yanında iki açılır menü. Gruplama: Liste / Evrak Türüne / Evrak Kaynağına / Yıla göre. Sıralama: tarih (yeni→eski, eski→yeni), belge adı (A-Z, Z-A). Prototip: evrak kaynağı şimdilik klasörden türetilir.",
      akis,
      olgunluk: "PROTOTIP",
      gecmis: [iz] as never,
    },
  });
}
console.log("Kaydedildi:", baslik, akis);
await prisma.$disconnect();

// @ts-ignore - .mts uzantili ortak istemci (tsx ile calisir)
import { prisma } from "./_istemci.mts";

// Kullanim: npx tsx scripts/gelistirme-kaydi-mesajlasma.mts [YAPILIYOR|TEST|YAYINDA]
const baslik = "Mesajlaşma: görev içi @etiket ve kişiden kişiye direkt mesaj";
const akis = (process.argv[2] ?? "YAPILIYOR") as "YAPILIYOR" | "TEST" | "YAYINDA";
const iz = { t: new Date().toISOString(), kim: "Claude", ozet: `Durum: ${akis}` };
const durum = { akis, yayinTarihi: akis === "YAYINDA" ? new Date() : null };

const mevcut = await prisma.gelistirme.findFirst({ where: { baslik } });
if (mevcut) {
  const gecmis = Array.isArray(mevcut.gecmis) ? mevcut.gecmis : [];
  await prisma.gelistirme.update({ where: { id: mevcut.id }, data: { ...durum, gecmis: [...gecmis, iz] as never } });
} else {
  await prisma.gelistirme.create({
    data: {
      baslik,
      modul: "Görevler",
      aciklama:
        "Aşama 1: görev yorumlarında @etiket (etiketlenene bildirim), yorum düzeltme ve geri çekme (iz tutulur). Aşama 2: kişiden kişiye kısa direkt mesaj (okundu bilgisi, düzeltme, geri çekme, mesajı göreve çevirme). Genel grup sohbeti kapsam dışı.",
      olgunluk: "PROTOTIP",
      ...durum,
      gecmis: [iz],
    },
  });
}
console.log("Kaydedildi:", baslik, durum.akis);
await prisma.$disconnect();

import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const baslik = "Ödeme talebi: form değişince eski PDF yeniden kullanılmasın";
if (await prisma.gelistirme.findFirst({ where: { baslik } })) console.log("Zaten var:", baslik);
else {
  await prisma.gelistirme.create({
    data: {
      baslik,
      aciklama: "Satır silme ve vade düğmeleriyle yapılan değişikliklerden sonra önceki PDF gönderilebiliyordu. Belge artık formun güncel içeriğiyle karşılaştırılıyor.",
      modul: "Müvekkil Ekonomisi",
      akis: "YAYINDA",
      olgunluk: "PROTOTIP",
      yayinTarihi: new Date(),
      gecmis: [{ t: new Date().toISOString(), kim: "Claude", ozet: "Bu sohbetten kaydedildi" }],
    },
  });
  console.log("Eklendi:", baslik);
}
await prisma.$disconnect();

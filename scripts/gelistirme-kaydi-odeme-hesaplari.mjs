import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const baslik = "Ödeme talep formu: logo, kaşe/imza ve banka bazlı QR kod, çoklu banka hesabı";
const g = await prisma.gelistirme.findFirst({ where: { baslik } });
if (!g) console.log("Kayıt bulunamadı:", baslik);
else if (g.akis === "YAYINDA") console.log("Zaten yayında");
else {
  await prisma.gelistirme.update({
    where: { id: g.id },
    data: {
      akis: "YAYINDA",
      olgunluk: "PROTOTIP",
      yayinTarihi: new Date(),
      aciklama: "Büro ortak kayıtlı banka hesapları, hesaba bağlı QR görseli ve kaşe/imza ekrandan yüklenir; yalnız yönetici/finans yetkilisi değiştirir; kaldırma geri alınabilir. Görseller kullanıcı tarafından yüklenecek.",
      gecmis: [...(Array.isArray(g.gecmis) ? g.gecmis : []), { t: new Date().toISOString(), kim: "Claude", ozet: "Yayına alındı (BTTF)" }],
    },
  });
  console.log("Güncellendi");
}
await prisma.$disconnect();

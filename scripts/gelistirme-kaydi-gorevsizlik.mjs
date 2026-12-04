import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const baslik = "Görevsizlik / Yetkisizlik: aynı dosyada yeni mahkeme ve esas";
const akis = process.argv[2] ?? "YAPILIYOR";
const kayit = { t: new Date().toISOString(), kim: "Claude", ozet: akis === "YAPILIYOR" ? "İşe başlandı" : "Yayına gönderildi, kullanıcı denemesi bekliyor" };
const var_ = await prisma.gelistirme.findFirst({ where: { baslik } });
if (var_) {
  await prisma.gelistirme.update({ where: { id: var_.id }, data: { akis, gecmis: [...(var_.gecmis ?? []), kayit] } });
} else {
  await prisma.gelistirme.create({
    data: {
      baslik,
      aciklama: "Görevsizlik/yetkisizlik kararı sonrası dosya aynı kartta kalır: eski mahkeme ve esas geçmişe yazılır, yenisi girilir, yanlış giriş geri alınır, iki haftalık gönderme talebi için görev açılır.",
      modul: "Dava Dosyaları",
      akis,
      olgunluk: "PROTOTIP",
      gecmis: [kayit],
    },
  });
}
console.log("Kaydedildi:", akis);
await prisma.$disconnect();

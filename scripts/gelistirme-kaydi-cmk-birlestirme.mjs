import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const baslik = "CMK dosyaları ortak dosya kartında (tek tip kart)";
if (!(await prisma.gelistirme.findFirst({ where: { baslik } }))) {
  await prisma.gelistirme.create({ data: { baslik, modul: "CMK Dosyaları", akis: "TEST", olgunluk: "BETA",
    aciklama: "CMK dosyaları da dava/icra gibi aynı dosya kartını (Genel, Evraklar, Görevler, Tebligatlar, Dosya Ekonomisi) kullanır. Dosya türü 'CMK Dosyası'; CMK'ya özgü bilgiler (TCKN, hüküm, ceza, nüfus bilgileri, dosya özeti) yalnız bu türde ek modül olarak görünür. Eski kayıtlar aynı kimlikle taşındı, eski tablo silinmedi (geri dönüş mümkün). Yanlış girilen CMK bilgisi 'CMK bilgilerini düzenle' ile düzeltilir.",
    gecmis: [{ t: new Date().toISOString(), kim: "Claude", ozet: "Sohbetten kaydedildi" }] } });
}
await prisma.$disconnect();

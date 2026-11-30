import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const iz = (o) => ({ t: new Date().toISOString(), kim: "Claude", ozet: o });
const liste = [
  { baslik: "Cari hesaplar Excel sekme düzeni: Genel Özet + her cari ayrı sekme, aynı sayfa şablonu", modul: "Dosya Ekonomisi", akis: "YAPILIYOR", olgunluk: "PROTOTIP",
    aciklama: "Müvekkil carileri tek sıra sekme çubuğunda (en solda Genel Özet). Her cari sayfasının üstünde Borçlandırılan/Karşılanan/Kalan özeti ve iki net düğme: Borçlandır, Para Trafiğinden Aktar. Para trafiğinde bekleyen para varken cari borcu açıksa 'buraya aktarılsın mı' önerisi. Mevcut formlar ve kayıtlar değişmez; yalnız gezinme ve yerleşim." },
];
for (const g of liste) {
  const mevcut = await prisma.gelistirme.findFirst({ where: { baslik: g.baslik } });
  if (mevcut) { console.log("Zaten var:", g.baslik); continue; }
  await prisma.gelistirme.create({ data: { baslik: g.baslik, aciklama: g.aciklama, modul: g.modul, akis: g.akis, olgunluk: g.olgunluk, yayinTarihi: null, gecmis: [iz("Kullanıcı isteğiyle kaydedildi")] } });
  console.log("Eklendi:", g.baslik);
}
await prisma.$disconnect();

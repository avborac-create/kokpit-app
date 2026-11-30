import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const iz = (o) => ({ t: new Date().toISOString(), kim: "Claude", ozet: o });
const liste = [
  { baslik: "Genel Hesap Özeti: tüm cari hesapların tek işaretli, tek tablo özeti", modul: "Dosya Ekonomisi", akis: "TEST", olgunluk: "BETA",
    aciklama: "Genel durum sekmesinin başına: Borçlandırılan / Karşılanan / Kalan sütunlu tek tablo; tek işaret kuralı (− müvekkil bize borçlu, + müvekkil alacaklı); para trafiği ayrı satır; toplam = genel hesap özeti. Karşılanan borçtan fazlaysa 'borçlandırma kaydı eksik olabilir' uyarısı. Veri değişmez, yalnız gösterim." },
];
for (const g of liste) {
  const mevcut = await prisma.gelistirme.findFirst({ where: { baslik: g.baslik } });
  if (mevcut) { console.log("Zaten var:", g.baslik); continue; }
  await prisma.gelistirme.create({ data: { baslik: g.baslik, aciklama: g.aciklama, modul: g.modul, akis: g.akis, olgunluk: g.olgunluk, yayinTarihi: null, gecmis: [iz("Bu sohbetten kaydedildi")] } });
  console.log("Eklendi:", g.baslik);
}
await prisma.$disconnect();

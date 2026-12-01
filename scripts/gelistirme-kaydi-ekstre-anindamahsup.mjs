import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const iz = (o) => ({ t: new Date().toISOString(), kim: "Claude", ozet: o });
const liste = [
  { baslik: "Müvekkil Ekstresi (klasik ön muhasebe görünümü)", modul: "Dosya Ekonomisi", akis: "YAYINDA", olgunluk: "PROTOTIP",
    aciklama: "Tek tarih sıralı liste: borçlandırmalar (ödendi/ödenmedi) ve gelen paralar (dağıtıldı/dağıtılmadı), yürüyen bakiye, hesap hesap özet. Mahsup/virman satırları listede görünmez, durum bilgisini doldurur." },
  { baslik: "ANINDA MAHSUP etiketi (gelen para ile aynı gün yapılan mahsup)", modul: "Dosya Ekonomisi", akis: "YAYINDA", olgunluk: "PROTOTIP",
    aciklama: "Gelen paranın geldiği gün yapılan mahsup satırı 'ANINDA MAHSUP: AKDİ VEKALET', sonradan yapılan 'MAHSUP: …' yazar. Kullanıcı yorumuna göre ayarlanacak." },
  { baslik: "Mahsup durum yazısı sadeleşti", modul: "Dosya Ekonomisi", akis: "YAYINDA", olgunluk: "BETA",
    aciklama: "'✓ Mahsup edildi' ya da 'Kalan ₺X'. Düzenle yanındaki yanlış '0' yazısı giderildi." },
];
for (const g of liste) {
  if (await prisma.gelistirme.findFirst({ where: { baslik: g.baslik } })) continue;
  await prisma.gelistirme.create({ data: { baslik: g.baslik, aciklama: g.aciklama, modul: g.modul, akis: g.akis, olgunluk: g.olgunluk, yayinTarihi: new Date(), gecmis: [iz("Bu sohbetten kaydedildi")] } });
  console.log("Eklendi:", g.baslik);
}
await prisma.$disconnect();

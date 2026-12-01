import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
const iz = (o) => ({ t: new Date().toISOString(), kim: "Claude", ozet: o });
const liste = [
  { baslik: "Müvekkilden ödeme iste: PDF'i panelden e-posta / WhatsApp ile doğrudan gönder", modul: "Müvekkil Ekonomisi", akis: "YAYINDA", olgunluk: "PROTOTIP",
    aciklama: "Hesap özeti PDF'i oluşturulunca müvekkilin kayıtlı e-postasına ekli gönderilir; WhatsApp'ta numara ve hazır mesaj açılır. Gönderilince talep otomatik 'İstendi' olur (WhatsApp'ta 'Gönderdim' onayıyla).", yayin: true },
  { baslik: "Müvekkilden ödeme iste: tüm müvekkiller için tek panel, İstendi/Geldi rozetleri ve filtre", modul: "Müvekkil Ekonomisi", akis: "TALEP", olgunluk: "PROTOTIP",
    aciklama: "Excel/Sheets'teki Masraf & Tahsilat Paneli mantığı: her müvekkil için İstendi/İstenmedi + Geldi(banka)/Gelmedi rozetleri, filtreler, geçmiş Excel taleplerinin tek seferlik aktarımı (onayla)." },
  { baslik: "Ödeme talep formu: logo, kaşe/imza ve banka bazlı QR kod, çoklu banka hesabı", modul: "Müvekkil Ekonomisi", akis: "TALEP", olgunluk: "PROTOTIP",
    aciklama: "Formda büro logosu, kaşe/imza ve seçilen bankanın QR kodu; kayıtlı banka hesapları listesi. Görseller kullanıcıdan bekleniyor." },
];
for (const g of liste) {
  const mevcut = await prisma.gelistirme.findFirst({ where: { baslik: g.baslik } });
  if (mevcut) { console.log("Zaten var:", g.baslik); continue; }
  await prisma.gelistirme.create({ data: { baslik: g.baslik, aciklama: g.aciklama, modul: g.modul, akis: g.akis, olgunluk: g.olgunluk, yayinTarihi: g.yayin ? new Date() : null, gecmis: [iz("Bu sohbetten kaydedildi")] } });
  console.log("Eklendi:", g.baslik);
}
await prisma.$disconnect();

// @ts-ignore - .mts uzantili ortak istemci (tsx ile calisir)
import { prisma } from "./_istemci.mts";

// Kullanim: npx tsx scripts/gelistirme-kaydi-ekonomi-menu-revizyonu.mts [TEST|YAYINDA]
const baslik = "Dosya ekonomisi arayüz revizyonu — 1. adım: sol hesap menüsü";
const arg = process.argv[2];
const akis = arg === "YAYINDA" ? ("YAYINDA" as const) : arg === "TEST" ? ("TEST" as const) : ("YAPILIYOR" as const);
const iz = { t: new Date().toISOString(), kim: "Claude", ozet: akis === "YAYINDA" ? "Yayına alındı" : akis === "TEST" ? "Teste alındı" : "Onaylandı, başlandı" };
const durum = { akis, yayinTarihi: akis === "YAYINDA" ? new Date() : null };

const mevcut = await prisma.gelistirme.findFirst({ where: { baslik } });
if (mevcut) {
  const gecmis = Array.isArray(mevcut.gecmis) ? mevcut.gecmis : [];
  await prisma.gelistirme.update({ where: { id: mevcut.id }, data: { ...durum, gecmis: [...gecmis, iz] as never } });
} else {
  await prisma.gelistirme.create({
    data: {
      baslik,
      modul: "Dosya Ekonomisi",
      aciklama:
        "Sol hesap menüsü: renk şeritli ve sıkışık bölümler (müvekkil mavi, adliye turuncu, karşı taraf kırmızı…); Dosya özeti (müvekkil düzeyinde Müvekkil özeti) menünün en üstünde, hiçbir grubun içinde değil; Para Trafiği Müvekkil Varlıkları başlığının altında; Müvekkil Varlıkları ve Borçlandırıcı Hesaplar alt başlıkları ile tüm bölümler yumuşakça katlanır (kapalıyken hesap sayısı rozeti); menü ile içerik arasındaki ayraç sürüklenerek genişletilir, çift tıklayınca sıfırlanır. Yalnız görünüm: hesap, kayıt ve veritabanı değişmez. Sonraki adımlar: hesap türü alanı (Müvekkil varlığı / Borçlandırıcı), Dosya özeti net sonuç ekranı, yerinde hesap yönetimi. Taslak: https://claude.ai/artifact/FqD6HnQBB2jtKLfFo6GHwp",
      olgunluk: "BETA",
      ...durum,
      gecmis: [iz],
    },
  });
}
console.log("Kaydedildi:", baslik, akis);
await prisma.$disconnect();

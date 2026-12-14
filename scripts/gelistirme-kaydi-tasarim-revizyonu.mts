// @ts-ignore - .mts uzantili ortak istemci (tsx ile calisir)
import { prisma } from "./_istemci.mts";

// Kullanim: npx tsx scripts/gelistirme-kaydi-tasarim-revizyonu.mts [TEST|YAYINDA]
const baslik = "Genel tasarım revizyonu — 1. adım: ortak temel (Sade görünüm)";
const arg = process.argv[2];
const akis = arg === "YAYINDA" ? ("YAYINDA" as const) : arg === "TEST" ? ("TEST" as const) : ("YAPILIYOR" as const);
const iz = { t: new Date().toISOString(), kim: "Claude", ozet: akis === "YAYINDA" ? "Yayına alındı" : akis === "TEST" ? "Teste alındı" : "Onaylandı, başlandı" };
const durum = { akis, yayinTarihi: akis === "YAYINDA" ? new Date() : null };

const benzer = await prisma.gelistirme.findMany({ where: { baslik: { contains: "tasarım revizyonu", mode: "insensitive" } }, select: { id: true, baslik: true, akis: true } });
console.log("Benzer kayıtlar:", benzer);

const mevcut = await prisma.gelistirme.findFirst({ where: { baslik } });
if (mevcut) {
  const gecmis = Array.isArray(mevcut.gecmis) ? mevcut.gecmis : [];
  await prisma.gelistirme.update({ where: { id: mevcut.id }, data: { ...durum, gecmis: [...gecmis, iz] as never } });
} else {
  await prisma.gelistirme.create({
    data: {
      baslik,
      modul: "Genel Arayüz",
      aciklama:
        "Yalnız Material 3, Apple HIG, Fluent 2 ve Liquid Glass UI kaynaklı yeni 'Sade' görünüm: düz koyu gri zemin, tek mavi vurgu, okunaklı gri tonları, yazı ölçeği (28/20/16/14/12), içerik kutuları camsız; cam yalnız menü ve üst çubukta. Görevler ekranında görev satırları kompakt, durum nokta+kelime, Odak kutusu sade. Görünüm menüsünden eski palete dönülebilir. Taslak: https://claude.ai/artifact/CA7NSekrQ1YDFZNzvTA7CP",
      olgunluk: "BETA",
      ...durum,
      gecmis: [iz],
    },
  });
}
console.log("Kaydedildi:", baslik, akis);
await prisma.$disconnect();

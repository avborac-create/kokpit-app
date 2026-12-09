// @ts-ignore
import { prisma } from "./_istemci.mts";
const baslik = "Veri girişi: İstanbul Anadolu 88. Asliye Ceza 2026/432 (ana) + Soruşturma 2026/3505 (alt dosya)";
let g = await prisma.gelistirme.findFirst({ where: { baslik } });
g ??= await prisma.gelistirme.create({ data: { baslik, aciklama: "Ceza ana dosyası, altında soruşturma dosyası; sorumlu avukat Bora Çolakoğlu; iddianame + duruşma davetiyesi evrakları; duruşma takvimi ve 1 hafta önceki uyarı.", modul: "dava-dosyasi", akis: "YAPILIYOR", olgunluk: "BETA", gecmis: [{ t: new Date().toISOString(), kim: "Claude", ozet: "Talep alındı, işe başlandı" }] as never } });
console.log(g.id);
await prisma.$disconnect();

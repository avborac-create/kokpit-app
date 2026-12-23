import { PrismaClient } from "@prisma/client";

// Daha once gonderilmis ve panoda karti OLMAYAN onerileri Gelistirmeler panosuna (Talep) ekler.
// Oneri kayitlarina dokunmaz. Varsayilan: sadece listeler (DRY-RUN). Yazmak icin --yaz.
// Kullanim: node -r dotenv/config scripts/oneri-panoya-aktar.mjs [--yaz] [--hepsi]
const prisma = new PrismaClient();
const yaz = process.argv.includes("--yaz");
const hepsi = process.argv.includes("--hepsi"); // islenmis olanlar dahil
const ISARET = "Öneri No: ";

const oneriler = await prisma.oneri.findMany({
  where: hepsi ? {} : { islendiMi: false },
  include: { kullanici: true },
  orderBy: { olusturmaTarihi: "asc" },
});

let eklenen = 0;
for (const o of oneriler) {
  const var_ = await prisma.gelistirme.findFirst({ where: { aciklama: { contains: ISARET + o.id } }, select: { id: true } });
  if (var_) continue;
  const ilk = o.metin.split("\n")[0].trim().replace(/\s+/g, " ");
  const baslik = ilk.length > 80 ? `${ilk.slice(0, 77)}…` : ilk;
  console.log(`${yaz ? "EKLENDİ" : "EKLENECEK"}: ${baslik} (${o.kullanici.adSoyad}, ${o.olusturmaTarihi.toLocaleString("tr-TR")})`);
  if (yaz) {
    await prisma.gelistirme.create({
      data: {
        baslik: baslik || "Öneri",
        aciklama: `${o.metin.slice(0, 1800)}\n\nGönderen: ${o.kullanici.adSoyad} · Sayfa: ${o.sayfaYolu}\n${ISARET}${o.id}`,
        modul: "Öneri Yolla",
        olusturanId: o.kullaniciId,
        gecmis: [{ t: new Date().toISOString(), kim: "Sistem", ozet: "Geçmiş öneri panoya aktarıldı (Talep)" }],
      },
    });
  }
  eklenen++;
}
console.log(`${eklenen} öneri ${yaz ? "panoya eklendi" : "eklenecek (dry-run; yazmak için --yaz)"}.`);
await prisma.$disconnect();

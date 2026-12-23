// TAM YEDEKTEN GERI YUKLEME. Kullanim:
//   node -r dotenv/config scripts/tam-yedek-geri-yukle.mjs <yedek-klasoru>            (KURU CALISMA: yalniz dogrular, hicbir sey yazmaz)
//   node -r dotenv/config scripts/tam-yedek-geri-yukle.mjs <yedek-klasoru> --uygula   (BOS bir veritabanina yazar)
// Guvenlik: hedef veritabani bos degilse --uygula reddedilir (var olan veri ezilmez). Once YENI/GECICI bir
// veritabaninda deneyin (DATABASE_URL'i gecici bir veritabanina yonlendirip `prisma migrate deploy` calistirin).
// Not: Vercel Blob dosyalari bu betikle geri yuklenmez; blob/ klasorunde ve blob-listesi.json'da saklidir.
import { PrismaClient, Prisma } from "@prisma/client";
import { createHash } from "crypto";
import { readFileSync, existsSync } from "fs";
import path from "path";

const klasor = process.argv[2];
const uygula = process.argv.includes("--uygula");
if (!klasor || !existsSync(path.join(klasor, "manifest.json"))) {
  console.error("Kullanim: geri-yukle <yedek-klasoru> [--uygula]  (klasorde manifest.json olmali)");
  process.exit(1);
}
const manifest = JSON.parse(readFileSync(path.join(klasor, "manifest.json"), "utf-8"));
for (const [rel, h] of Object.entries(manifest.sha256)) {
  if (createHash("sha256").update(readFileSync(path.join(klasor, rel))).digest("hex") !== h) {
    console.error(`BOZUK DOSYA: ${rel}`);
    process.exit(1);
  }
}
console.log(`Yedek dogrulandi: ${Object.keys(manifest.sha256).length} dosya, ${manifest.toplamKayit} kayit, tarih ${manifest.olusturma}`);
if (manifest.sorunlar?.length) console.warn("Yedegin kendi uyarilari:\n- " + manifest.sorunlar.join("\n- "));

const revive = (v) => {
  if (v === null || typeof v !== "object") return v;
  if (Array.isArray(v)) return v.map(revive);
  if (v.$tur === "Date") return new Date(v.d);
  if (v.$tur === "BigInt") return BigInt(v.d);
  if (v.$tur === "Decimal") return new Prisma.Decimal(v.d);
  if (v.$tur === "BytesDosya") return readFileSync(path.join(klasor, v.yol));
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, revive(x)]));
};
const veri = JSON.parse(readFileSync(path.join(klasor, "veritabani.json"), "utf-8"));

if (!uygula) {
  console.log("KURU CALISMA bitti: yedek saglam. Geri yuklemek icin --uygula ekleyin (bos veritabaninda).");
  process.exit(0);
}

const prisma = new PrismaClient();
try {
  for (const anahtar of Object.keys(veri)) {
    if ((await prisma[anahtar].count()) > 0) throw new Error(`Hedef veritabani bos degil (${anahtar}). Geri yukleme durduruldu.`);
  }
  // Yabanci anahtar sirasi bilinmedigi icin: basarisiz olan tablolar sonraya birakilip turlar halinde denenir.
  let bekleyen = Object.keys(veri).filter((k) => veri[k].length > 0);
  for (let tur = 1; bekleyen.length && tur <= 15; tur++) {
    const sonraki = [];
    for (const anahtar of bekleyen) {
      try {
        const kayitlar = revive(veri[anahtar]);
        for (let i = 0; i < kayitlar.length; i += 500) {
          await prisma[anahtar].createMany({ data: kayitlar.slice(i, i + 500) });
        }
      } catch (e) {
        // Yarim kalan tabloyu temizle ki sonraki turda cift kayit olmasin
        await prisma[anahtar].deleteMany().catch(() => {});
        if (e?.code === "P2003" || e?.code === "P2002" || /foreign key/i.test(e?.message ?? "")) sonraki.push(anahtar);
        else throw new Error(`${anahtar}: ${e.message}`);
      }
    }
    if (sonraki.length === bekleyen.length) throw new Error(`Yabanci anahtar sirasi cozulemedi: ${sonraki.join(", ")}`);
    bekleyen = sonraki;
  }
  if (bekleyen.length) throw new Error(`Yuklenemeyen tablolar: ${bekleyen.join(", ")}`);
  for (const [anahtar, sayi] of Object.entries(manifest.sayilar)) {
    const gercek = await prisma[anahtar].count();
    if (gercek !== sayi) throw new Error(`Sayi uyusmuyor: ${anahtar} yedek=${sayi} veritabani=${gercek}`);
  }
  console.log("GERI YUKLEME TAMAM: tum tablo sayilari yedekle eslesti.");
} catch (e) {
  console.error("GERI YUKLEME HATASI:", e.message);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}

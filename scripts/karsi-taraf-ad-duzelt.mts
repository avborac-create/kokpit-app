// Kullanici onayli (2026-12-07): TAMAMI BUYUK karsi taraf adlarini "Ahmet Simsek" duzenine cevirir.
// Eski adlar scripts/karsi-taraf-ad-eski.json dosyasina yazilir. Geri alma: --geri-al
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { prisma } from "./_istemci.mjs";
import { baslikDuzeni } from "../src/core/metin/bicim";

const kayitYolu = new URL("./karsi-taraf-ad-eski.json", import.meta.url);
type Iz = { id: string; eski: string; yeni: string };

if (process.argv.includes("--geri-al")) {
  const izler: Iz[] = JSON.parse(readFileSync(kayitYolu, "utf8"));
  // Uzantisiz yazim gerekir (uzanti adi yeniden duzeltir).
  const { PrismaClient } = await import("@prisma/client");
  const ham = new PrismaClient();
  for (const i of izler) await ham.karsiTaraf.updateMany({ where: { id: i.id, ad: i.yeni }, data: { ad: i.eski } });
  console.log("Geri alindi:", izler.length);
  await ham.$disconnect();
} else {
  if (existsSync(kayitYolu)) throw new Error("Eski ad kaydi zaten var; uzerine yazilmaz.");
  const hepsi = await prisma.karsiTaraf.findMany({ select: { id: true, ad: true } });
  const izler: Iz[] = hepsi
    .filter((k) => k.ad === k.ad.toLocaleUpperCase("tr-TR") && baslikDuzeni(k.ad) !== k.ad)
    .map((k) => ({ id: k.id, eski: k.ad, yeni: baslikDuzeni(k.ad) }));
  writeFileSync(kayitYolu, JSON.stringify(izler, null, 2), "utf8");
  for (const i of izler) await prisma.karsiTaraf.update({ where: { id: i.id }, data: { ad: i.yeni } });
  const kalan = (await prisma.karsiTaraf.findMany({ select: { ad: true } })).filter((k) => baslikDuzeni(k.ad) !== k.ad);
  console.log("Cevrilen:", izler.length, "Kalan uyumsuz:", kalan.length);
}
await prisma.$disconnect();

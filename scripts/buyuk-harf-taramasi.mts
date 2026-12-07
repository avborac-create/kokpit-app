// SALT OKUNUR tarama: ad/baslik alanlarinda "Ahmet Simsek" duzenine uymayan (ornegin TAMAMI BUYUK) kayitlari listeler.
// Veriyi DEGISTIRMEZ. Cikti: scripts/buyuk-harf-listesi.json + ekrana ozet.
import "dotenv/config";
import { writeFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { KURALLAR } from "../src/core/db/metin-duzeni";
import { baslikDuzeni } from "../src/core/metin/bicim";

const p = new PrismaClient() as unknown as Record<string, { findMany: (a: object) => Promise<Record<string, unknown>[]> }>;
const rapor: { model: string; alan: string; id: string; mevcut: string; onerilen: string }[] = [];

for (const [model, alanlar] of Object.entries(KURALLAR)) {
  for (const [alan, kural] of Object.entries(alanlar)) {
    if (kural !== baslikDuzeni) continue;
    const delegate = p[model.charAt(0).toLowerCase() + model.slice(1)];
    const kayitlar = await delegate.findMany({});
    for (const k of kayitlar) {
      const mevcut = k[alan];
      if (typeof mevcut !== "string" || !mevcut.trim()) continue;
      const onerilen = baslikDuzeni(mevcut);
      if (onerilen !== mevcut) rapor.push({ model, alan, id: String(k.id ?? k.dosyaId ?? "-"), mevcut, onerilen });
    }
  }
}
writeFileSync(new URL("./buyuk-harf-listesi.json", import.meta.url), JSON.stringify(rapor, null, 2), "utf8");
const ozet: Record<string, number> = {};
for (const r of rapor) ozet[`${r.model}.${r.alan}`] = (ozet[`${r.model}.${r.alan}`] ?? 0) + 1;
console.log("OZET", ozet, "TOPLAM", rapor.length);
await (new PrismaClient()).$disconnect();

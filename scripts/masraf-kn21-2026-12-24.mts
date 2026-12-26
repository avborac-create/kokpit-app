// Tek seferlik: KN-21 (Istanbul 16. Idare Mah. 2025/4616) 24.12.2026 masraflari: baro pulu 164, vekaletname harci 104, adliye yol 300.
// Pilot golge dosyaya (KN-73) yazmaz. Yalniz ekleme; tekrar calistirilirsa eklemez.
import { Prisma } from "@prisma/client";
import { prisma } from "./_istemci.mjs";
const d = await prisma.davaDosyasi.findFirstOrThrow({ where: { kayitNo: 21, dosyaNo: "2025/4616 Esas" }, select: { id: true } });
if (d.id.startsWith("pilot-")) throw new Error("Pilot dosya, durdum.");
const sec = async (liste: string, kod: string) => (await prisma.secenekDegeri.findFirstOrThrow({ where: { kod, liste: { anahtar: liste } }, select: { id: true } })).id;
const cariKodId = await sec("cari_kod", "masraf_hesabi");
const tarih = new Date("2026-12-24");
const L = [
  { tur: "baro_pulu", tutar: "164.00", aciklama: "Vekalet pulu (baro pulu)" },
  { tur: "vekaletname_harci", tutar: "104.00", aciklama: "Vekalet suret harcı" },
  { tur: "diger", tutar: "300.00", aciklama: "Adliye yol masrafı" },
];
for (const x of L) {
  const turId = await sec("masraf_turu", x.tur);
  const var_ = await prisma.dosyaMasrafi.findFirst({ where: { dosyaId: d.id, turId, tarih } });
  if (var_) { console.log("zaten var:", x.tur); continue; }
  await prisma.dosyaMasrafi.create({ data: { dosyaId: d.id, cariKodId, turId, tarih, aciklama: x.aciklama, tutar: new Prisma.Decimal(x.tutar), yansitmaHedefi: "MUVEKKIL" } });
}
const m = await prisma.dosyaMasrafi.findMany({ where: { dosyaId: d.id }, orderBy: { olusturmaTarihi: "asc" }, select: { id: true, tarih: true, tutar: true, aciklama: true, tur: { select: { etiket: true } }, cariKod: { select: { etiket: true } }, yansitmaHedefi: true, dosya: { select: { kayitNo: true, dosyaNo: true } } } });
let top = 0; for (const x of m) { top += Number(x.tutar); console.log([x.id.slice(-6), `KN-${x.dosya.kayitNo}`, x.tarih.toISOString().slice(0, 10), x.tur.etiket, x.cariKod.etiket, x.yansitmaHedefi, String(x.tutar), x.aciklama].join(" | ")); }
console.log("satir:", m.length, "toplam:", top);
await prisma.$disconnect();

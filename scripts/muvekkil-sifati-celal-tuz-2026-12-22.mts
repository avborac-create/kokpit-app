// Tek seferlik: Celal Tuz sifatlari. KN-57 (2026/432) -> Sanik (liste degeri); KN-69 (2026/585) -> Diger: Ilgili (sirket yetkilisi).
// Yalniz sifat alanlari; cari kayitlara dokunmaz. Onceki degerler: KN-57 Diger:"Sanik", KN-69 liste:"Musteki".
import { prisma } from "./_istemci.mjs";
const sanik = (await prisma.secenekDegeri.findFirstOrThrow({ where: { kod: "sanik", liste: { anahtar: "muvekkil_sifati" } }, select: { id: true } })).id;
await prisma.davaDosyasi.update({ where: { kayitNo: 57 }, data: { muvekkilSifati: "DIGER", muvekkilSifatiId: sanik, muvekkilSifatiDiger: null, surum: { increment: 1 } } });
await prisma.davaDosyasi.update({ where: { kayitNo: 69 }, data: { muvekkilSifati: "DIGER", muvekkilSifatiId: null, muvekkilSifatiDiger: "İlgili (müşteki BAEV Gıda'nın şirket yetkilisi; dosyada taraf değil)", surum: { increment: 1 } } });
console.log(JSON.stringify(await prisma.davaDosyasi.findMany({ where: { kayitNo: { in: [57, 69] } }, select: { kayitNo: true, dosyaNo: true, muvekkilSifati: true, muvekkilSifatiDiger: true, muvekkilSifatiDegeri: { select: { etiket: true } }, aciklama: true } })));
const h = await prisma.cariHareketi.groupBy({ by: ["dosyaId"], where: { dosya: { kayitNo: { in: [57, 69] } } }, _count: true });
console.log("cari satir sayilari:", JSON.stringify(h));
await prisma.$disconnect();

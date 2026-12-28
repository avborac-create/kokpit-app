// Tek seferlik: KN-70/71/72 SMS numaralari. Yalniz not/telefon guncellemesi; eski degerler cikti olarak yazdirilir.
import { prisma } from "./_istemci.mjs";
const YANLIS = "T.C. kimlik no ve telefon SMS'te yok.";
const L = [
  { kn: 70, telefon: "05327076887", not: "T.C. kimlik no SMS'te yok. SMS'teki numara: 0532 707 6887 (kimin numarası belirtilmemiş)." },
  { kn: 71, telefon: null, not: "T.C. kimlik no SMS'te yok. SMS'teki numara: mahkeme santrali 0216 303 33 33, dahili 632." },
  { kn: 72, telefon: null, not: "T.C. kimlik no SMS'te yok. SMS'teki numara: mahkeme santrali 0216 303 33 33, dahili 782." },
];
for (const x of L) {
  const d = await prisma.davaDosyasi.findFirstOrThrow({ where: { kayitNo: x.kn }, select: { id: true, dosyaNo: true, cmkEki: { select: { telefon: true, notlar: true } } } });
  console.log(`ESKI KN-${x.kn}`, JSON.stringify(d.cmkEki));
  const eski = d.cmkEki?.notlar ?? "";
  if (!eski.includes(YANLIS)) { console.log("not zaten duzeltilmis/farkli, atlandi:", x.kn); continue; }
  await prisma.cMKDosyaEki.update({ where: { davaDosyasiId: d.id }, data: { notlar: eski.replace(YANLIS, x.not), ...(x.telefon ? { telefon: x.telefon } : {}) } });
  console.log(`YENI KN-${x.kn}`, JSON.stringify(await prisma.cMKDosyaEki.findUnique({ where: { davaDosyasiId: d.id }, select: { muvekkilAdi: true, telefon: true, notlar: true } })));
}
await prisma.$disconnect();

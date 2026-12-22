// Tek seferlik: 3 CMK SMS'inden dosya (sanik). Mukerrer kontrolu var; tekrar calistirilirsa eklemez. Yalniz ekleme.
import { prisma } from "./_istemci.mjs";
const secenek = async (liste: string, kod: string) =>
  (await prisma.secenekDegeri.findFirstOrThrow({ where: { kod, liste: { anahtar: liste } }, select: { id: true } })).id;
const avukat = await prisma.kullanici.findFirstOrThrow({ where: { adSoyad: { contains: "olakoğlu", mode: "insensitive" } }, select: { id: true } });
const L = [
  { sira: 34, no: "2026/880", suc: "Mala zarar verme", kisi: "Nuh Sait Ulaş", sms: "NUH SAIT ULAS", yas: "Y.23, S.1", t: "2027-06-17T09:45:00+03:00" },
  { sira: 26, no: "2026/632", suc: "Dolandırıcılık", kisi: "Hüseyin Can Polat", sms: "HUSEYIN CAN POLAT", yas: "Y.25, S.1", t: "2027-04-09T13:45:00+03:00" },
  { sira: 27, no: "2026/961", suc: "Dolandırıcılık", kisi: "Muhammet Beştaş", sms: "MUHAMMET BESTAS", yas: "Y.21, S.1", t: "2027-05-04T09:35:00+03:00" },
];
for (const x of L) {
  const birim = `İstanbul Anadolu ${x.sira}. Asliye Ceza Mahkemesi`;
  const ayniNo = await prisma.davaDosyasi.findFirst({ where: { birimAdi: birim, dosyaNo: x.no }, select: { kayitNo: true } });
  const ayniKisi = await prisma.cMKDosyaEki.findFirst({ where: { muvekkilAdi: { equals: x.kisi, mode: "insensitive" } }, select: { davaDosyasi: { select: { kayitNo: true, dosyaNo: true, birimAdi: true } } } });
  if (ayniNo || ayniKisi) { console.log("MUKERRER, yazilmadi:", x.no, JSON.stringify(ayniNo), JSON.stringify(ayniKisi)); continue; }
  await prisma.adliBirim.upsert({ where: { ad: birim }, update: {}, create: { ad: birim, adliye: "İstanbul Anadolu", tur: "Asliye Ceza Mahkemesi", sira: x.sira } });
  const d = await prisma.davaDosyasi.create({ data: {
    konu: x.suc, davaKonusu: x.suc, birimAdi: birim, dosyaNo: x.no,
    turId: await secenek("dosya_turu", "cmk_dosyasi"), yargiKoluId: await secenek("yargi_kolu", "ceza"),
    durumId: await secenek("dava_dosyasi_durumu", "acik"), durumKoduId: await secenek("dosya_durum_kodu", "derdest"),
    muvekkilSifati: "DIGER", muvekkilSifatiDiger: "Sanık", sorumluAvukatId: avukat.id, acilisTarihi: new Date(), durusmaTarihi: new Date(x.t),
    cmkEki: { create: { muvekkilAdi: x.kisi, cmkGorevlendirmeVarMi: true, cmkDurumu: "AKTIF", notlar: `CMK SMS'inden: sanık. SMS bilgisi: ${x.yas} (olduğu gibi yazıldı). İsim SMS'te ASCII yazıldı: ${x.sms}. T.C. kimlik no ve telefon SMS'te yok.` } },
  } });
  console.log("açıldı KN-" + d.kayitNo, birim, x.no, x.kisi, x.t);
}
console.log("--- dogrulama");
for (const x of L) {
  const d = await prisma.davaDosyasi.findFirst({ where: { dosyaNo: x.no, birimAdi: { contains: `Anadolu ${x.sira}. Asliye Ceza` } }, select: { kayitNo: true, birimAdi: true, dosyaNo: true, konu: true, durusmaTarihi: true, tur: { select: { kod: true } }, sorumluAvukat: { select: { adSoyad: true } }, cmkEki: { select: { muvekkilAdi: true, cmkDurumu: true } } } });
  console.log(JSON.stringify(d));
}
await prisma.$disconnect();

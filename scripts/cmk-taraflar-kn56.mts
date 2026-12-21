// Tek seferlik: KN-56 (Ist. Anadolu 52. Asliye Ceza 2026/852, BYU itiraz) taraflari - tensip zaptindan. Tekrar calistirilirsa eklemez.
// TC kimlik no evrakta yok, bos birakilir. Yalniz ekleme/baglama; silme yok.
import { prisma } from "./_istemci.mjs";

const d = await prisma.davaDosyasi.findUniqueOrThrow({ where: { kayitNo: 56 }, include: { muvekkiller: true } });
if (d.dosyaNo !== "2026/852") throw new Error("KN-56 beklenen dosya degil: " + d.dosyaNo);
const secenek = async (liste: string, kod: string) =>
  (await prisma.secenekDegeri.findFirstOrThrow({ where: { kod, liste: { anahtar: liste } }, select: { id: true } })).id;
const bora = await prisma.kullanici.findFirstOrThrow({ where: { eposta: "av.bora.c@gmail.com" }, select: { id: true } });

const musteri =
  (await prisma.musteri.findFirst({ where: { adSoyadUnvan: { equals: "Canan Yıldırım", mode: "insensitive" } } })) ??
  (await prisma.musteri.create({ data: {
    adSoyadUnvan: "Canan Yıldırım", tipId: await secenek("musteri_tipi", "gercek_kisi"), durumId: await secenek("musteri_durumu", "aktif"),
    sorumluAvukatId: bora.id, telefon: "05442609760", il: "İstanbul", ilce: "Kadıköy",
    adres: "Acıbadem Mah. Nakkaş Sk. Acelya B Blok No: 7/1 İç Kapı No: 15",
    notlar: "CMK görevlendirmesi (KN-56), müşteki/katılan. Aziz kızı, 16/07/1984 doğumlu. T.C. no evrakta yok — eklenecek.",
  } }));
if (!d.muvekkiller.some((m) => m.musteriId === musteri.id)) await prisma.dosyaMuvekkili.create({ data: { dosyaId: d.id, musteriId: musteri.id } });

const ad = "Tuba Yıldırım";
const kt = (await prisma.karsiTaraf.findFirst({ where: { musteriId: musteri.id, ad: { equals: ad, mode: "insensitive" } } })) ??
  (await prisma.karsiTaraf.create({ data: { musteriId: musteri.id, ad, notlar: "Sanık. Orhanettin ve Güllüzar kızı, 02/06/1976 doğumlu. Müdafii: Av. İslam Korkmaz. Adres: Acıbadem Mah. Gayretli Sk. Pınar Apt No: 1 İç Kapı No: 14 Üsküdar/İstanbul." } }));
await prisma.dosyaKarsiTarafi.upsert({ where: { dosyaId_karsiTarafId: { dosyaId: d.id, karsiTarafId: kt.id } }, create: { dosyaId: d.id, karsiTarafId: kt.id }, update: {} });

await prisma.davaDosyasi.update({ where: { id: d.id }, data: { muvekkilSifati: "DIGER", muvekkilSifatiDiger: "Müşteki", sorumluAvukatId: d.sorumluAvukatId ?? bora.id, surum: { increment: 1 } } });

console.log(JSON.stringify(await prisma.davaDosyasi.findUniqueOrThrow({ where: { id: d.id }, select: { kayitNo: true, birimAdi: true, dosyaNo: true, muvekkilSifatiDiger: true, durusmaTarihi: true, sorumluAvukat: { select: { adSoyad: true } },
  muvekkiller: { select: { musteri: { select: { adSoyadUnvan: true } } } }, karsiTaraflar: { select: { karsiTaraf: { select: { ad: true } } } }, cmkEki: { select: { muvekkilAdi: true, cmkDurumu: true } } } })));
await prisma.$disconnect();

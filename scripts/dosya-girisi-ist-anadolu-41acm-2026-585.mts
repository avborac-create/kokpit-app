// Tek seferlik: Istanbul Anadolu 41. Asliye Ceza 2026/585 (haksiz rekabet; musteki BAEV Gida, sanik Taylan Karaman).
// Ozel vekalet ceza dava dosyasi (CMK degil). Musvekkil: mevcut Celal Tuz. Tekrar calistirilirsa eklemez. Yalniz ekleme.
import { prisma } from "./_istemci.mjs";

const BIRIM = "İstanbul Anadolu 41. Asliye Ceza Mahkemesi";
const DOSYA_NO = "2026/585";
const KONU = "Haksız rekabet";
const sec = async (liste: string, kod: string) =>
  (await prisma.secenekDegeri.findFirstOrThrow({ where: { kod, liste: { anahtar: liste } }, select: { id: true } })).id;

const var_ = await prisma.davaDosyasi.findFirst({ where: { dosyaNo: DOSYA_NO, birimAdi: { contains: "Anadolu 41. Asliye Ceza", mode: "insensitive" } } });
if (var_) { console.log("zaten var:", var_.id, var_.kayitNo); await prisma.$disconnect(); process.exit(0); }

const musteri = await prisma.musteri.findFirstOrThrow({ where: { adSoyadUnvan: { equals: "Celal Tuz", mode: "insensitive" } } });
const bora = await prisma.kullanici.findFirstOrThrow({ where: { eposta: "av.bora.c@gmail.com" }, select: { id: true } });
await prisma.adliBirim.upsert({ where: { ad: BIRIM }, update: {}, create: { ad: BIRIM, adliye: "İstanbul Anadolu", tur: "Asliye Ceza Mahkemesi", sira: 41 } });
const grup = (await prisma.uyusmazlikGrubu.findFirst({ where: { musteriId: musteri.id, ad: { equals: musteri.adSoyadUnvan, mode: "insensitive" } }, select: { id: true } })) ??
  (await prisma.uyusmazlikGrubu.create({ data: { musteriId: musteri.id, ad: musteri.adSoyadUnvan }, select: { id: true } }));
const karsi = (await prisma.karsiTaraf.findFirst({ where: { musteriId: musteri.id, ad: { equals: "Taylan Karaman", mode: "insensitive" } } })) ??
  (await prisma.karsiTaraf.create({ data: { musteriId: musteri.id, ad: "Taylan Karaman", notlar: "Sanık (2026/585). Vekili yok." } }));

const d = await prisma.davaDosyasi.create({
  data: {
    dosyaNo: DOSYA_NO, birimAdi: BIRIM, davaKonusu: KONU, konu: KONU,
    turId: await sec("dosya_turu", "dava_dosyasi"), yargiKoluId: await sec("yargi_kolu", "ceza"),
    muvekkilSifati: "DIGER", muvekkilSifatiId: await sec("muvekkil_sifati", "musteki"),
    durumId: await sec("dava_dosyasi_durumu", "acik"), durumKoduId: await sec("dosya_durum_kodu", "karara_cikmis"),
    uyusmazlikGrubuId: grup.id, sorumluAvukatId: bora.id, acilisTarihi: new Date(),
    aciklama:
      "Müşteki: BAEV Gıda Ticaret Ltd. Şti. (müvekkil Celal Tuz'un işletmesi). Sanık: Taylan Karaman.\n" +
      "Olay: Sanık tarafından müvekkile ait işletmeye yönelik 'kıllı hamburger' şeklinde Google işletme profiline yorum yapılması.\n" +
      "Durum: Karara çıkmış, karar özü beraat; karara itiraz edildi. Karar ve itiraz tarihleri girilmedi (bilinmiyor).\n" +
      "İlişkili dosya: 2026/432 (İstanbul Anadolu 88. Asliye Ceza) ile aynı olay; Dosya Kümesi kurulunca kümeye alınacak.",
    muvekkiller: { create: [{ musteriId: musteri.id }] },
    karsiTaraflar: { create: [{ karsiTarafId: karsi.id }] },
  },
});
console.log(JSON.stringify(await prisma.davaDosyasi.findUniqueOrThrow({ where: { id: d.id }, select: {
  id: true, kayitNo: true, dosyaNo: true, birimAdi: true, konu: true, muvekkilSifatiDiger: true,
  tur: { select: { etiket: true } }, durumKodu: { select: { etiket: true } }, 
  muvekkiller: { select: { musteri: { select: { adSoyadUnvan: true } } } }, karsiTaraflar: { select: { karsiTaraf: { select: { ad: true } } } } } })));
await prisma.$disconnect();

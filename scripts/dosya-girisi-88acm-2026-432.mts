// Istanbul Anadolu 88. Asliye Ceza 2026/432 (ana) + Cumhuriyet Basavciligi sorusturma 2026/3505 (alt dosya).
//   npx tsx scripts/dosya-girisi-88acm-2026-432.mts          -> kuru
//   npx tsx scripts/dosya-girisi-88acm-2026-432.mts --yaz    -> yazar (tekrar calistirilabilir; var olani atlar)
// @ts-ignore
import { prisma } from "./_istemci.mts";
import { readFileSync } from "fs";

const yaz = process.argv.includes("--yaz");
const RESIMLER = "C:/Users/bora.c/AppData/Local/Temp/claude/b28d7f1580913879/4d518911-3c2b-478a-84d0-20a13b8b57d3/images";
const ANA = { birim: "İstanbul Anadolu 88. Asliye Ceza Mahkemesi", no: "2026/432" };
const ALT = { birim: "İstanbul Anadolu Cumhuriyet Başsavcılığı", no: "2026/3505" };
const KONU = "Kasten yaralama (TCK 86/1, 87/3, 53) — sanık Celal Tuz, müşteki Taylan Karaman; suç tarihi 05.01.2026, Kadıköy";
const ACILIS = new Date("2026-06-16T12:00:00Z");
const DURUSMA = new Date("2026-12-21T09:55:00");

const EVRAKLAR = [
  // [hedef, dosya, klasor, ad, tarih, orijinalAd]
  ["alt", "2.jpg", "İddianame", "İddianame — sayfa 1 (taraflar, suç, deliller, soruşturma evrakı)", "2026-06-16"],
  ["alt", "1.jpg", "İddianame", "İddianame — sayfa 2 (sonuç ve istem)", "2026-06-16"],
  ["ana", "3.jpg", "Tebligatlar", "Duruşma davetiyesi (Örnek 25) — 21.12.2026 09:55", "2026-06-16"],
];

async function main() {
  const bora = await prisma.kullanici.findFirstOrThrow({ where: { eposta: "av.bora.c@gmail.com" }, select: { id: true, adSoyad: true } });
  const sec = async (liste: string, kod: string) => (await prisma.secenekDegeri.findFirstOrThrow({ where: { liste: { anahtar: liste }, kod }, select: { id: true } })).id;
  const [turId, yargiKoluId, durumId, tipId, mDurumId] = await Promise.all([sec("dosya_turu", "dava_dosyasi"), sec("yargi_kolu", "ceza"), sec("dava_dosyasi_durumu", "acik"), sec("musteri_tipi", "gercek_kisi"), sec("musteri_durumu", "aktif")]);
  console.log(`Sorumlu avukat: ${bora.adSoyad} | Mod: ${yaz ? "YAZ" : "KURU"}`);
  if (!yaz) { for (const e of EVRAKLAR) console.log(`[kuru] ${e[0]} | ${e[2]} | ${e[3]} | ${(readFileSync(`${RESIMLER}/${e[1]}`).length / 1024).toFixed(0)} KB`); return; }

  for (const [b, tur, sira] of [[ANA.birim, "Asliye Ceza Mahkemesi", 88], [ALT.birim, "Cumhuriyet Başsavcılığı", 1]] as const)
    await prisma.adliBirim.upsert({ where: { ad: b }, update: {}, create: { ad: b, adliye: "İstanbul Anadolu", tur, sira } });

  let musteri = await prisma.musteri.findFirst({ where: { adSoyadUnvan: { equals: "Celal Tuz", mode: "insensitive" } } });
  musteri ??= await prisma.musteri.create({ data: { adSoyadUnvan: "Celal Tuz", tipId, durumId: mDurumId, sorumluAvukatId: bora.id, il: "İstanbul", ilce: "Kadıköy",
    adres: "Dumlupınar Mah. Yumurtacı Abdibey Cad. A Blok Sitesi A Blok No:4A İç Kapı No:88 Kadıköy/İstanbul",
    notlar: "Baba adı Abdulhakim, anne adı Mevlüde; d.t. 19.12.1994; nüfus: Siirt/Merkez/Halenzê köyü, 17 cilt, 275 aile sıra, 102 sıra. T.C. kimlik no UYAP evrakında maskeli — eklenecek." } });
  let grup = await prisma.uyusmazlikGrubu.findFirst({ where: { musteriId: musteri.id, ad: { equals: musteri.adSoyadUnvan, mode: "insensitive" } } });
  grup ??= await prisma.uyusmazlikGrubu.create({ data: { musteriId: musteri.id, ad: musteri.adSoyadUnvan } });
  let karsi = await prisma.karsiTaraf.findFirst({ where: { musteriId: musteri.id, ad: { equals: "Taylan Karaman", mode: "insensitive" } } });
  karsi ??= await prisma.karsiTaraf.create({ data: { musteriId: musteri.id, ad: "Taylan Karaman", notlar: "Müşteki. Ekrem oğlu, Dürdane'den; d.t. 12.06.1994; Dönekse Mah. Boğazbaşı Küme Evleri No:156A Niksar/Tokat." } });

  const ortak = { turId, yargiKoluId, durumId, muvekkilSifati: "DIGER" as const, muvekkilSifatiDiger: "Sanık", uyusmazlikGrubuId: grup.id, sorumluAvukatId: bora.id, acilisTarihi: ACILIS,
    muvekkiller: { create: [{ musteriId: musteri.id }] }, karsiTaraflar: { create: [{ karsiTarafId: karsi.id }] } };

  let ana = await prisma.davaDosyasi.findFirst({ where: { birimAdi: ANA.birim, dosyaNo: ANA.no } });
  ana ??= await prisma.davaDosyasi.create({ data: { ...ortak, dosyaNo: ANA.no, birimAdi: ANA.birim, konu: KONU, davaKonusu: KONU, durusmaTarihi: DURUSMA,
    aciklama: "Ana dosya. İddianame İstanbul Anadolu Cumhuriyet Başsavcılığı Soruşturma 2026/3505, Esas 2026/39648, İddianame 2026/32664. Hedef süre formu: 25.06.2026. CMK 176/2 zorla getirme, 206/1 delillerin ortaya konulması, 98/3 yakalama emri ihtarı." } });
  console.log(`Ana: KN-${ana.kayitNo} (${ana.id})`);

  let alt = await prisma.davaDosyasi.findFirst({ where: { birimAdi: ALT.birim, dosyaNo: ALT.no } });
  alt ??= await prisma.davaDosyasi.create({ data: { ...ortak, dosyaNo: ALT.no, birimAdi: ALT.birim, konu: `Soruşturma — ${KONU}`, davaKonusu: "Soruşturma 2026/3505, Esas 2026/39648, İddianame 2026/32664 (Kasten yaralama)",
    anaDosyaId: ana.id, altSiraNo: 1,
    aciklama: "Soruşturma dosyası (ana ceza dosyasının alt dosyası). İddianame 16.06.2026 (Cumhuriyet Savcısı Seda Sağlam). Deliller: müşteki beyanı, şüpheli savunması, kamera görüntüleri, adli sicil, ATK raporu (kemik kırığı, yaşamsal fonksiyonlara etki orta derece), tanık Halil İbrahim Kıçkı." } });
  console.log(`Alt: KN-${alt.kayitNo} (${alt.id}) -> ana KN-${ana.kayitNo}`);

  for (const [hedef, dosya, klasor, ad, tarih] of EVRAKLAR) {
    const d = hedef === "ana" ? ana : alt;
    if (await prisma.cMKEvrak.findFirst({ where: { davaDosyasiId: d.id, klasor, ad } })) { console.log(`atlandi: ${ad}`); continue; }
    const icerik = readFileSync(`${RESIMLER}/${dosya}`);
    await prisma.cMKEvrak.create({ data: { davaDosyasiId: d.id, klasor, ad, evrakTarihi: new Date(`${tarih}T12:00:00Z`), mimeTipi: "image/jpeg", boyutBayt: icerik.length, onizlemeTuru: "RESIM",
      icerik: { create: { orijinalAd: dosya, orijinal: icerik, metin: null } } } });
    console.log(`yuklendi: ${hedef} | ${klasor} | ${ad}`);
  }

  const yerAdi = ANA.birim;
  for (const t of [
    { tarih: new Date("2026-12-21T00:00:00Z"), saat: "09:55", baslik: `Duruşma — ${yerAdi} 2026/432 Esas (Celal Tuz)`, tur: "DURUSMA" as const, takvim: "DURUSMA", yer: yerAdi },
    { tarih: new Date("2026-12-14T00:00:00Z"), saat: null, baslik: "UYARI: 21.12 / 09:55 — 88. Asliye Ceza 2026/432 DURUŞMA HAFTAYA (Celal Tuz)", tur: "NOT" as const, takvim: "DURUSMA", yer: null },
  ]) {
    if (await prisma.takvimOgesi.findFirst({ where: { davaDosyasiId: ana.id, baslik: t.baslik } })) continue;
    await prisma.takvimOgesi.create({ data: { ...t, davaDosyasiId: ana.id, sorumluId: bora.id, olusturanId: bora.id } });
    console.log(`takvim: ${t.baslik}`);
  }
}
main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());

// Drive'daki "Buro Masraf Foyu" verisini Masraf Foyu Teslimi modulune aktarir.
// Veri dosyasi repoda DEGILDIR (muvekkil adlari icerir); yolu arguman olarak verilir.
// Kullanim (DATABASE_URL dolu ortamda):
//   npx tsx scripts/foy-aktar.mts --veri=<foy-verisi.json>                -> KURU CALISMA: ne yazilacagini ve bakiyeleri gosterir, yazmaz
//   npx tsx scripts/foy-aktar.mts --veri=<...> --uygula                   -> yazar (once yedek alin)
//   npx tsx scripts/foy-aktar.mts --geri-al                               -> yalniz bu betigin yazdigi foy/avans kayitlarini kaldirir
// Mevcut hicbir kayda dokunulmaz; yalniz yeni masraf_foyleri / masraf_avanslari satirlari eklenir.
import { readFileSync } from "node:fs";
import { prisma } from "./_istemci.mjs";

const ISARET = "aktarim:drive-foy-2026-12-24";
const arg = (ad: string) => process.argv.find((a) => a.startsWith(`--${ad}=`))?.slice(ad.length + 3);
const iz = (ozet: string) => [{ t: new Date().toISOString(), kim: "Aktarım betiği", ozet: `${ozet} (${ISARET})` }];

type Satir = { aciklama: string; tutar: number; tarih?: string; siklik?: string; isTuru?: string; isKonusu?: string; muvekkil?: string; karsiTaraf?: string; dosyaBilgisi?: string; teyit?: string };
type Veri = { kisi: string; acilis: { tarih: string; tutar: number; aciklama: string }; aylar: { donem: string; satirlar: Satir[] }[]; avanslar: { tarih: string; tutar: number; aciklama: string }[] };

if (process.argv.includes("--geri-al")) {
  const hepsi = await prisma.masrafFoyu.findMany({ select: { id: true, iz: true } });
  const ids = hepsi.filter((f) => JSON.stringify(f.iz).includes(ISARET)).map((f) => f.id);
  const a = await prisma.masrafAvansi.findMany({ select: { id: true, iz: true } });
  const aIds = a.filter((x) => JSON.stringify(x.iz).includes(ISARET)).map((x) => x.id);
  // Betigin kendi actigi foyler silinir; mevcut (bos) bir foye eklenmisse yalniz eklenen satirlar kaldirilir.
  const satirlar = await prisma.masrafFoyuSatiri.findMany({ select: { id: true, iz: true } });
  const sIds = satirlar.filter((x) => JSON.stringify(x.iz).includes(ISARET)).map((x) => x.id);
  await prisma.masrafFoyuSatiri.deleteMany({ where: { id: { in: sIds } } });
  const acilan = hepsi.filter((f) => JSON.stringify(f.iz).includes("Föy Drive'dan aktarıldı")).map((f) => f.id);
  await prisma.masrafFoyu.deleteMany({ where: { id: { in: acilan } } });
  await prisma.masrafAvansi.deleteMany({ where: { id: { in: aIds } } });
  console.log("Geri alindi: foy", ids.length, "avans", aIds.length);
} else {
  const yol = arg("veri");
  if (!yol) throw new Error("--veri=<foy-verisi.json> verilmeli.");
  const v: Veri = JSON.parse(readFileSync(yol, "utf8"));
  const k = await prisma.kullanici.findFirst({ where: { adSoyad: v.kisi } });
  if (!k) throw new Error(`Kullanici bulunamadi: ${v.kisi}`);
  const var_ = (await prisma.masrafFoyu.findMany({ where: { kisiId: k.id }, select: { iz: true } })).some((f) => JSON.stringify(f.iz).includes(ISARET));
  if (var_) throw new Error("Bu veri zaten aktarilmis (once --geri-al).");

  const avans = v.acilis.tutar + v.avanslar.reduce((a, x) => a + x.tutar, 0);
  console.log(`Kisi: ${k.adSoyad} | Acilis: ${v.acilis.tutar} | Avans girisi: ${v.avanslar.length} | Foy: ${v.aylar.length}`);
  let harcama = 0;
  for (const ay of v.aylar) {
    const t = ay.satirlar.reduce((a, s) => a + s.tutar, 0);
    harcama += t;
    const teyit = ay.satirlar.filter((s) => s.teyit || !s.tarih).length;
    console.log(`${ay.donem}  satir ${String(ay.satirlar.length).padStart(2)}  harcama ${String(t).padStart(6)}  (tarihsiz/teyitli ${teyit})`);
  }
  console.log(`Toplam avans ${avans} - harcama ${harcama} = guncel avans ${avans - harcama}`);

  if (process.argv.includes("--uygula")) {
    await prisma.$transaction(async (tx) => {
      await tx.masrafAvansi.create({ data: { kisiId: k.id, kisiAdi: k.adSoyad, tur: "ACILIS", tarih: new Date(v.acilis.tarih), tutar: v.acilis.tutar, aciklama: v.acilis.aciklama, iz: iz("Açılış") } });
      for (const a of v.avanslar) await tx.masrafAvansi.create({ data: { kisiId: k.id, kisiAdi: k.adSoyad, tur: "AVANS", tarih: new Date(a.tarih), tutar: a.tutar, aciklama: a.aciklama, iz: iz("Avans") } });
      for (const ay of v.aylar) {
        // Ayni donemde kullanicinin actigi BOS taslak varsa onu kullanir (cifte foy olmasin); satiri olan foyde durur.
        const var_ = await tx.masrafFoyu.findFirst({ where: { kisiId: k.id, donem: ay.donem, etiket: null }, include: { _count: { select: { satirlar: true } } } });
        if (var_ && (var_._count.satirlar > 0 || var_.durum !== "TASLAK")) throw new Error(`${ay.donem} icin dolu/teslim edilmis foy var; aktarim durduruldu (hicbir sey yazilmadi).`);
        const f = var_
          ? await tx.masrafFoyu.update({ where: { id: var_.id }, data: { iz: [...(var_.iz as object[]), ...iz("Drive aktarımı bu boş föye eklendi")] } })
          : await tx.masrafFoyu.create({ data: { kisiId: k.id, kisiAdi: k.adSoyad, donem: ay.donem, iz: iz("Föy Drive'dan aktarıldı (taslak; teslim edilmedi)") } });
        let sira = 0;
        for (const s of ay.satirlar) {
          await tx.masrafFoyuSatiri.create({
            data: {
              foyId: f.id, aciklama: s.aciklama, tutar: s.tutar, tarih: s.tarih ? new Date(s.tarih) : null, siklik: s.siklik ?? "TEK", isTuru: s.isTuru ?? null,
              isKonusu: s.isKonusu ?? null, muvekkil: s.muvekkil ?? null, karsiTaraf: s.karsiTaraf ?? null, dosyaBilgisi: s.dosyaBilgisi ?? null,
              teyitGerekli: !s.tarih || !!s.teyit, sira: sira++, iz: iz(s.teyit ? `Aktarıldı, teyit: ${s.teyit}` : "Aktarıldı"),
            },
          });
        }
      }
    }, { maxWait: 20000, timeout: 300000 }); // uzak veritabaninda 95 satir icin varsayilan 5 sn yetmiyor
    console.log("YAZILDI.");
  } else console.log("Kuru calisma: hicbir sey yazilmadi. Yazmak icin --uygula ekleyin.");
}
await prisma.$disconnect();

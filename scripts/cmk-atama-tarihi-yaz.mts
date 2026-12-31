// CMK SMS'lerindeki atama (SMS geliş) tarihlerini ilgili CMK dosyalarına işler (tek seferlik, 28 Ara 2026).
//   npx tsx scripts/cmk-atama-tarihi-yaz.mts        -> KURU: yalnız eşleşmeyi raporlar, DB'ye YAZMAZ
//   npx tsx scripts/cmk-atama-tarihi-yaz.mts --yaz  -> boş atama tarihlerini yazar
// Önceden dolu atama tarihi ASLA ezilmez (elle girilen korunur). Eşleşme: mahkeme + esas no.
import { prisma } from "./_istemci.mts";

// [mahkeme, esas no, atama tarihi-saati (İstanbul)] - SMS görüntülerinde mesajın hemen üstündeki tarih.
const SMSLER: [string, string, string][] = [
  ["86. ASLIYE CEZA", "2026/404", "2026-07-03T12:20"],
  ["20. AGIR CEZA", "2025/176", "2026-07-03T15:32"],
  ["3. COCUK", "2026/517", "2026-07-06T08:41"],
  ["5. AGIR CEZA", "2026/339", "2026-12-08T10:15"],
  ["79. ASLIYE CEZA", "2026/879", "2026-12-08T16:25"],
  ["52. ASLIYE CEZA", "2026/852", "2026-12-09T12:30"],
  ["24. ASLIYE CEZA", "2026/529", "2026-12-10T09:59"],
  ["2. AGIR CEZA", "2026/569", "2026-12-11T09:06"],
  ["16. AGIR CEZA", "2026/374", "2026-12-11T14:31"],
  ["26. ASLIYE CEZA", "2026/829", "2026-12-14T09:03"],
  ["4. AGIR CEZA", "2026/329", "2026-12-14T13:45"],
  ["3. AGIR CEZA", "2026/389", "2026-12-14T16:58"],
  ["57. ASLIYE CEZA", "2026/267", "2026-12-15T09:43"],
  ["17. ASLIYE CEZA", "2026/517", "2026-12-15T14:27"],
  ["34. ASLIYE CEZA", "2026/880", "2026-12-18T11:44"],
  ["26. ASLIYE CEZA", "2026/632", "2026-12-21T08:32"],
  ["27. ASLIYE CEZA", "2026/961", "2026-12-22T08:34"],
];

// Kullanıcı onaylı elle eşleştirme (SMS'teki esas no -> Kokpit'teki kayıtlı dosya no).
const TAKMA: Record<string, string> = {
  "79. ASLIYE CEZA|2026/879": "2026/876", // SMS 879, Kokpit kaydı 876
  "2. AGIR CEZA|2026/569": "2026/569 Talimat", // Kokpit'te "Talimat" ekiyle kayıtlı
};

const yaz = process.argv.includes("--yaz");
const sade = (s: string) =>
  s.toLocaleUpperCase("tr-TR").replaceAll("Ğ", "G").replaceAll("Ü", "U").replaceAll("Ş", "S").replaceAll("İ", "I").replaceAll("I", "I").replaceAll("Ö", "O").replaceAll("Ç", "C").replace(/\s+/g, " ");

const dosyalar = await prisma.davaDosyasi.findMany({
  where: { tur: { is: { kod: "cmk_dosyasi" } }, cmkEki: { isNot: null } },
  select: { id: true, birimAdi: true, dosyaNo: true, cmkEki: { select: { atamaTarihi: true } } },
});
// Not: tür kodu farklıysa CMK_TUR_KODU (queries.ts) ile aynıdır.
const kullanilan = new Set<string>();
let yazilan = 0;
const eslesmeyen: string[] = [];
for (const [mahkeme, esas, tarih] of SMSLER) {
  const adaylar = dosyalar.filter((d) => {
    const b = sade(d.birimAdi ?? "");
    const no = (d.dosyaNo ?? "").replace(/E$/i, "").trim();
    return b.includes(mahkeme) && no === (TAKMA[`${mahkeme}|${esas}`] ?? esas);
  });
  if (adaylar.length !== 1) {
    eslesmeyen.push(`${mahkeme} ${esas} -> ${adaylar.length === 0 ? "Kokpit'te yok" : "birden çok eşleşme"} (${tarih})`);
    continue;
  }
  const d = adaylar[0];
  kullanilan.add(d.id);
  if (d.cmkEki?.atamaTarihi) {
    console.log(`ATLANDI (dolu) ${mahkeme} ${esas}: ${d.cmkEki.atamaTarihi.toISOString()}`);
    continue;
  }
  console.log(`${yaz ? "YAZILDI" : "YAZILIR"} ${mahkeme} ${esas} <- ${tarih}`);
  if (yaz) {
    await prisma.cMKDosyaEki.update({ where: { davaDosyasiId: d.id }, data: { atamaTarihi: new Date(`${tarih}:00+03:00`) } });
    yazilan++;
  }
}
console.log(`\nSMS'i bulunamayan/eşleşmeyen: ${eslesmeyen.length}`);
for (const e of eslesmeyen) console.log("  - " + e);
const bos = dosyalar.filter((d) => !kullanilan.has(d.id) && !d.cmkEki?.atamaTarihi);
console.log(`\nGörüntülerde SMS'i olmayıp atama tarihi boş kalan CMK dosyası: ${bos.length}`);
for (const d of bos) console.log(`  - ${d.birimAdi} ${d.dosyaNo}`);
console.log(yaz ? `\nYazılan: ${yazilan}` : "\nKURU çalıştırma: hiçbir şey yazılmadı.");
await prisma.$disconnect();

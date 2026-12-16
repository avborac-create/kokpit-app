// CMK'dan atanmadigi halde "CMK Dosyasi" turunde kalmis dosyayi Dava Dosyasi turune alir.
// Kayit silinmez; CMK ek bilgileri (cmk_dosya_ekleri) yerinde kalir; yalniz "tur" degisir.
// Kullanim (DATABASE_URL dolu bir ortamda):
//   npx tsx scripts/cmk-turu-duzelt.mts                      -> KURU CALISMA: adaylari listeler, hicbir sey yazmaz
//   npx tsx scripts/cmk-turu-duzelt.mts --uygula --id=<id>   -> o dosyanin turunu Dava Dosyasi yapar (eski tur kaydedilir)
//   npx tsx scripts/cmk-turu-duzelt.mts --geri-al            -> kaydedilen eski turlere doner
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { prisma } from "./_istemci.mjs";

const izYolu = new URL("./cmk-turu-eski.json", import.meta.url);
type Iz = { id: string; eskiTurId: string; yeniTurId: string; zaman: string };
const arg = (ad: string) => process.argv.find((a) => a.startsWith(`--${ad}=`))?.split("=")[1];

if (process.argv.includes("--geri-al")) {
  const izler: Iz[] = JSON.parse(readFileSync(izYolu, "utf8"));
  for (const i of izler) await prisma.davaDosyasi.updateMany({ where: { id: i.id, turId: i.yeniTurId }, data: { turId: i.eskiTurId } });
  console.log("Geri alindi:", izler.length);
} else if (process.argv.includes("--uygula")) {
  const id = arg("id");
  if (!id) throw new Error("--id=<dosya id> verilmeli.");
  const d = await prisma.davaDosyasi.findUnique({ where: { id }, include: { tur: true } });
  if (!d || d.tur?.kod !== "cmk_dosyasi") throw new Error("Dosya bulunamadi ya da zaten CMK turunde degil.");
  const hedef = await prisma.secenekDegeri.findFirst({ where: { kod: "dava_dosyasi", liste: { anahtar: "dosya_turu" } } });
  if (!hedef) throw new Error("'dava_dosyasi' turu bulunamadi.");
  const eski: Iz[] = existsSync(izYolu) ? JSON.parse(readFileSync(izYolu, "utf8")) : [];
  eski.push({ id, eskiTurId: d.turId!, yeniTurId: hedef.id, zaman: new Date().toISOString() });
  writeFileSync(izYolu, JSON.stringify(eski, null, 2), "utf8");
  await prisma.davaDosyasi.update({ where: { id }, data: { turId: hedef.id } });
  console.log("Tur degisti:", d.dosyaNo, d.birimAdi, "| ESKI:", d.tur?.etiket, "-> YENI:", hedef.etiket, "(geri almak icin --geri-al)");
} else {
  const adaylar = await prisma.davaDosyasi.findMany({
    where: { tur: { is: { kod: "cmk_dosyasi" } } },
    select: { id: true, dosyaNo: true, birimAdi: true, konu: true, cmkEki: { select: { muvekkilAdi: true, cmkGorevlendirmeVarMi: true } } },
  });
  for (const a of adaylar) {
    const sus = /ma[gğ]dur/i.test(a.cmkEki?.muvekkilAdi ?? "") || a.cmkEki?.cmkGorevlendirmeVarMi === false;
    console.log(sus ? "SUPHELI" : "       ", a.id, a.dosyaNo, a.birimAdi, "|", a.cmkEki?.muvekkilAdi, "| CMK atamasi:", a.cmkEki?.cmkGorevlendirmeVarMi);
  }
  console.log("\nKuru calisma: hicbir sey yazilmadi.");
}
await prisma.$disconnect();

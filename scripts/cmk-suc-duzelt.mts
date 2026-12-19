// CMK dosyalarında "Suç" alanına yanlışlıkla yazılmış talimat/esas bilgisini ayırır.
// Örn. "Talimat (Elazığ 3. Ağır Ceza 2026/197 E.) — Sarkıntılık ..." -> Suç: "Sarkıntılık ...",
// talimat bilgisi CMK notlarına eklenir (eski not korunur). Hiçbir kayıt silinmez.
// Kullanım (DATABASE_URL dolu bir ortamda):
//   npx tsx scripts/cmk-suc-duzelt.mts                        -> KURU ÇALIŞMA: tüm CMK Suç değerlerini listeler (id, mevcut, önerilen), yazmaz
//   npx tsx scripts/cmk-suc-duzelt.mts --uygula --id=<id>     -> yalnız o dosyayı düzeltir (eski değerler cmk-suc-eski.json'a yazılır)
//   npx tsx scripts/cmk-suc-duzelt.mts --uygula --hepsi       -> otomatik ayrışabilen tüm kayıtları düzeltir
//   npx tsx scripts/cmk-suc-duzelt.mts --geri-al              -> kaydedilen eski değerlere döner
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { prisma } from "./_istemci.mjs";
import { eskiTalimatSucunuAyir, sucAlaniHatasi } from "../src/modules/cmk-dosyalari/lib/suc-alani";

const izYolu = new URL("./cmk-suc-eski.json", import.meta.url);
type Iz = { id: string; yeniKonu: string; eskiKonu: string; eskiDavaKonusu: string | null; eskiNotlar: string | null; yeniNotlar: string | null; zaman: string };
const arg = (ad: string) => process.argv.find((a) => a.startsWith(`--${ad}=`))?.split("=")[1];
const izOku = (): Iz[] => (existsSync(izYolu) ? JSON.parse(readFileSync(izYolu, "utf8")) : []);

if (process.argv.includes("--geri-al")) {
  const izler = izOku();
  for (const i of izler.reverse()) {
    await prisma.davaDosyasi.updateMany({ where: { id: i.id, konu: i.yeniKonu }, data: { konu: i.eskiKonu, davaKonusu: i.eskiDavaKonusu } });
    await prisma.cMKDosyaEki.updateMany({ where: { davaDosyasiId: i.id }, data: { notlar: i.eskiNotlar } });
  }
  console.log("Geri alındı:", izler.length);
} else {
  const dosyalar = await prisma.davaDosyasi.findMany({
    where: { tur: { is: { kod: "cmk_dosyasi" } } },
    select: { id: true, dosyaNo: true, birimAdi: true, konu: true, davaKonusu: true, cmkEki: { select: { muvekkilAdi: true, notlar: true } } },
  });
  const uygula = process.argv.includes("--uygula");
  const sadeceId = arg("id");
  if (uygula && !sadeceId && !process.argv.includes("--hepsi")) throw new Error("--id=<id> ya da --hepsi verilmeli.");
  for (const d of dosyalar) {
    const ayrim = eskiTalimatSucunuAyir(d.konu);
    const supheli = !ayrim && sucAlaniHatasi(d.konu) !== null;
    const etiket = ayrim ? "DÜZELTİLECEK" : supheli ? "ELLE BAKIN  " : d.konu.length > 90 || d.konu.includes(";") ? "UZUN/ÇOKLU  " : "tamam       ";
    console.log(etiket, d.id, "|", d.birimAdi, d.dosyaNo, "|", d.cmkEki?.muvekkilAdi, "\n   mevcut   :", d.konu, ayrim ? `\n   önerilen : ${ayrim.suc}\n   notlara  : Talimat veren mahkeme/esas: ${ayrim.talimatBilgisi}` : "");
    if (!uygula || !ayrim || (sadeceId && sadeceId !== d.id)) continue;
    const ek = `Talimat veren mahkeme/esas: ${ayrim.talimatBilgisi}`;
    const yeniNotlar = d.cmkEki?.notlar?.includes(ek) ? d.cmkEki.notlar : [d.cmkEki?.notlar, ek].filter(Boolean).join("\n");
    const izler = izOku();
    izler.push({ id: d.id, yeniKonu: ayrim.suc, eskiKonu: d.konu, eskiDavaKonusu: d.davaKonusu, eskiNotlar: d.cmkEki?.notlar ?? null, yeniNotlar, zaman: new Date().toISOString() });
    writeFileSync(izYolu, JSON.stringify(izler, null, 2), "utf8");
    await prisma.davaDosyasi.update({ where: { id: d.id }, data: { konu: ayrim.suc, davaKonusu: ayrim.suc, surum: { increment: 1 } } });
    await prisma.cMKDosyaEki.update({ where: { davaDosyasiId: d.id }, data: { notlar: yeniNotlar } });
    console.log("   -> uygulandı (geri almak için --geri-al)");
  }
  if (!uygula) console.log("\nKuru çalışma: hiçbir şey yazılmadı.");
}
await prisma.$disconnect();

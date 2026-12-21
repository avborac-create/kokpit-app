// TAM YEDEK: veritabaninin tamami + evrak/belge baytlari + Vercel Blob dosyalari + kod paketi.
// Kullanim: node -r dotenv/config scripts/tam-yedek-al.mjs [--hedef "D:/KOKPIT-YEDEKLERI"] [--hedef "<Google Drive klasoru>"]
//
// Ciktisi tek bir klasordur: kokpit-tam-yedek-YYYY-MM-DD_HH-MM/
//   veritabani.json   -> tum tablolar (Date/BigInt/Decimal tur etiketli; Bytes sutunlari dosya isaretcisi)
//   baytlar/          -> her Bytes sutunu ayri dosya (CMK evrak orijinali, onizleme, bordro, izin belgesi ...)
//   blob/             -> veritabaninda adi gecen Vercel Blob dosyalari (BLOB_READ_WRITE_TOKEN gerekir)
//   kod.bundle        -> git deposunun tamami (git varsa)
//   ortam-anahtarlari.txt -> .env'deki ANAHTAR ADLARI (degerler YAZILMAZ; sifreler Drive'a gitmesin)
//   manifest.json     -> sayilar + her dosyanin SHA-256 ozeti (geri yukleme ve denetim icin)
// Yarim yedek asla "tamam" sayilmaz: once ".tmp" klasorune yazilir, dogrulanir, sonra yeniden adlandirilir.
// Herhangi bir tablo/dosya alinamazsa cikis kodu 1 olur (sessiz eksik yedek yok).
import { PrismaClient, Prisma } from "@prisma/client";
import { createHash } from "crypto";
import { execFileSync } from "child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KOK = path.join(__dirname, "..");
const SAKLAMA_GUNU = 30;
const MIN_YEDEK_SAYISI = 7; // yas ne olursa olsun en az bu kadar yedek klasorde kalir

const hedefler = [path.join(KOK, "yedekler")];
const arg = process.argv.slice(2);
for (let i = 0; i < arg.length; i++) if (arg[i] === "--hedef" && arg[i + 1]) hedefler.push(arg[++i]);
if (process.env.KOKPIT_YEDEK_IKINCI_KLASOR) hedefler.push(process.env.KOKPIT_YEDEK_IKINCI_KLASOR);
if (hedefler.length === 1 && existsSync("D:/")) hedefler.push("D:/KOKPIT-YEDEKLERI");

const prisma = new PrismaClient();
const sorunlar = [];
const sha = (buf) => createHash("sha256").update(buf).digest("hex");
const p2 = (n) => String(n).padStart(2, "0");
const damga = () => {
  const d = new Date();
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}_${p2(d.getHours())}-${p2(d.getMinutes())}`;
};
const guvenliAd = (s) => String(s).replace(/[^A-Za-z0-9._-]/g, "_");

// Tur etiketli JSON: geri yuklemede Date/BigInt/Decimal tipleri kaybolmasin.
function etiketle(v) {
  if (v === null || v === undefined) return v;
  if (v instanceof Date) return { $tur: "Date", d: v.toISOString() };
  if (typeof v === "bigint") return { $tur: "BigInt", d: v.toString() };
  if (Prisma.Decimal.isDecimal?.(v)) return { $tur: "Decimal", d: v.toString() };
  if (Array.isArray(v)) return v.map(etiketle);
  if (typeof v === "object" && !Buffer.isBuffer(v) && !(v instanceof Uint8Array)) {
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, etiketle(x)]));
  }
  return v;
}

async function main() {
  const ad = `kokpit-tam-yedek-${damga()}`;
  const gecici = path.join(hedefler[0], `${ad}.tmp`);
  rmSync(gecici, { recursive: true, force: true });
  mkdirSync(path.join(gecici, "baytlar"), { recursive: true });
  mkdirSync(path.join(gecici, "blob"), { recursive: true });
  const ozetler = {}; // dosya -> sha256
  const yaz = (rel, icerik) => {
    const tam = path.join(gecici, rel);
    mkdirSync(path.dirname(tam), { recursive: true });
    writeFileSync(tam, icerik);
    ozetler[rel] = sha(icerik);
  };

  // --- 1) Veritabani -------------------------------------------------------
  const modeller = Prisma.dmmf.datamodel.models;
  const veri = {};
  const sayilar = {};
  const blobUrller = new Set();
  const blobRe = /^https:\/\/[^\s"]*blob\.vercel-storage\.com\/[^\s"]+$/;
  let bytSayisi = 0;

  for (const model of modeller) {
    const anahtar = model.name.charAt(0).toLowerCase() + model.name.slice(1);
    const bytAlanlari = model.fields.filter((f) => f.type === "Bytes").map((f) => f.name);
    const idAlani = model.fields.find((f) => f.isId)?.name; // bilesik anahtarlar icin asagida sira no kullanilir
    let kayitlar;
    try {
      kayitlar = await prisma[anahtar].findMany();
    } catch (e) {
      if (e?.code === "P2022") {
        const tablo = model.dbName ?? model.name;
        kayitlar = await prisma.$queryRawUnsafe(`SELECT * FROM "${tablo}"`);
        sorunlar.push(`Sutun farki (ham SELECT ile alindi): ${model.name}`);
      } else {
        sorunlar.push(`TABLO ALINAMADI: ${model.name} (${e?.code ?? e?.message})`);
        continue;
      }
    }
    kayitlar.forEach((k, i) => {
      for (const a of bytAlanlari) {
        if (k[a] == null) continue;
        const rel = `baytlar/${guvenliAd(model.name)}/${guvenliAd(k[idAlani] ?? i)}__${a}.bin`;
        yaz(rel, Buffer.from(k[a]));
        k[a] = { $tur: "BytesDosya", yol: rel, sha256: ozetler[rel] };
        bytSayisi++;
      }
      for (const [alan, deger] of Object.entries(k)) {
        if (typeof deger === "string" && blobRe.test(deger)) blobUrller.add(deger);
        else if (alan !== "gecmis" && deger && typeof deger === "object" && !deger.$tur && JSON.stringify(deger).includes("blob.vercel-storage.com")) {
          for (const m of JSON.stringify(deger).match(/https:\/\/[^\s"\\]*blob\.vercel-storage\.com\/[^\s"\\]+/g) ?? []) blobUrller.add(m);
        }
      }
    });
    veri[anahtar] = etiketle(kayitlar);
    sayilar[anahtar] = kayitlar.length;
  }
  yaz("veritabani.json", Buffer.from(JSON.stringify(veri)));

  // --- 2) Vercel Blob dosyalari -----------------------------------------------
  let blobIndirilen = 0;
  if (blobUrller.size > 0) {
    if (!process.env.BLOB_READ_WRITE_TOKEN) {
      sorunlar.push(`BLOB ALINAMADI: ${blobUrller.size} dosya var ama BLOB_READ_WRITE_TOKEN .env'de yok`);
    } else {
      const { get } = await import("@vercel/blob");
      const liste = {};
      for (const url of blobUrller) {
        try {
          const s = await get(url, { access: "private" });
          if (!s || s.stream === null) throw new Error("depoda yok");
          const parcalar = [];
          const r = s.stream.getReader();
          for (;;) {
            const { done, value } = await r.read();
            if (done) break;
            parcalar.push(value);
          }
          const rel = `blob/${sha(url).slice(0, 16)}__${guvenliAd(path.basename(new URL(url).pathname))}`;
          yaz(rel, Buffer.concat(parcalar));
          liste[url] = rel;
          blobIndirilen++;
        } catch (e) {
          sorunlar.push(`BLOB ALINAMADI: ${url} (${e.message})`);
        }
      }
      yaz("blob-listesi.json", Buffer.from(JSON.stringify(liste, null, 2)));
    }
  }

  // --- 3) Kod paketi + ortam anahtar adlari --------------------------------------
  try {
    const paket = path.join(gecici, "kod.bundle");
    execFileSync("git", ["-C", KOK, "bundle", "create", paket, "--all"], { stdio: "pipe" });
    ozetler["kod.bundle"] = sha(readFileSync(paket));
  } catch (e) {
    sorunlar.push(`KOD PAKETI ALINAMADI (git yok ya da depo degil): ${e.message.split("\n")[0]}`);
  }
  try {
    const env = readFileSync(path.join(KOK, ".env"), "utf-8");
    const anahtarlar = env.split(/\r?\n/).map((s) => s.match(/^\s*([A-Z0-9_]+)\s*=/)?.[1]).filter(Boolean);
    yaz("ortam-anahtarlari.txt", Buffer.from(anahtarlar.join("\n") + "\n"));
  } catch {
    sorunlar.push(".env okunamadi (ortam anahtar adlari yazilmadi)");
  }

  // --- 4) Manifest ve dogrulama --------------------------------------------------
  const toplamKayit = Object.values(sayilar).reduce((a, b) => a + b, 0);
  const manifest = {
    olusturma: new Date().toISOString(),
    tabloSayisi: Object.keys(sayilar).length,
    modelSayisi: modeller.length,
    toplamKayit,
    sayilar,
    bytDosyaSayisi: bytSayisi,
    blobBulunan: blobUrller.size,
    blobIndirilen,
    sorunlar,
    sha256: ozetler,
  };
  writeFileSync(path.join(gecici, "manifest.json"), JSON.stringify(manifest, null, 2));

  // Yeniden okuyup ozetleri karsilastir (yazma bozulmasi/yarim dosya kontrolu)
  for (const [rel, h] of Object.entries(ozetler)) {
    if (sha(readFileSync(path.join(gecici, rel))) !== h) sorunlar.push(`DOGRULAMA HATASI: ${rel}`);
  }
  if (Object.keys(sayilar).length !== modeller.length) sorunlar.push("Tum modeller alinamadi");

  const nihai = path.join(hedefler[0], ad);
  if (sorunlar.some((s) => /ALINAMADI|DOGRULAMA|Tum modeller/.test(s))) {
    renameSync(gecici, path.join(hedefler[0], `${ad}.EKSIK`));
    console.error(`YEDEK EKSIK/HATALI (klasor ${ad}.EKSIK):\n- ${sorunlar.join("\n- ")}`);
    process.exitCode = 1;
  } else {
    rmSync(nihai, { recursive: true, force: true });
    renameSync(gecici, nihai);
    console.log(`Tam yedek alindi: ${nihai} (${manifest.tabloSayisi} tablo, ${toplamKayit} kayit, ${bytSayisi} bayt dosyasi, ${blobIndirilen}/${blobUrller.size} blob)`);
    if (sorunlar.length) console.warn("Uyarilar:\n- " + sorunlar.join("\n- "));
  }

  // --- 5) Diger hedeflere kopya + saklama ------------------------------------------
  for (const h of hedefler.slice(1)) {
    try {
      if (!existsSync(path.parse(path.resolve(h)).root)) throw new Error("surucu yok");
      mkdirSync(h, { recursive: true });
      if (existsSync(nihai)) {
        cpSync(nihai, path.join(h, ad), { recursive: true });
        console.log(`Kopya yazildi: ${h}`);
      }
    } catch (e) {
      console.error(`KOPYA YAZILAMADI (${h}): ${e.message}`);
      process.exitCode = 1;
    }
  }
  for (const h of hedefler) {
    if (!existsSync(h)) continue;
    const yedekler = readdirSync(h)
      .filter((d) => d.startsWith("kokpit-tam-yedek-") && !d.endsWith(".tmp") && !d.endsWith(".EKSIK"))
      .map((d) => ({ d, m: statSync(path.join(h, d)).mtimeMs }))
      .sort((a, b) => b.m - a.m);
    yedekler.slice(MIN_YEDEK_SAYISI).forEach(({ d, m }) => {
      if ((Date.now() - m) / 86_400_000 > SAKLAMA_GUNU) rmSync(path.join(h, d), { recursive: true, force: true });
    });
  }
}

main()
  .catch((e) => {
    console.error("Yedekleme HATASI:", e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

import { createHash } from "node:crypto";
import { sade, tarihOku, tutarOku, type Hucre } from "./oku";

// Büronun Google Sheets tahsilat listelerini okur. Ay sayfalarının sütunları yıllar içinde değiştiği için
// sütunlar yerine göre değil başlığına göre bulunur; tanınmayan sütunlar da "alanlar" içinde saklanır.

export type Isaret = "ISLENDI" | "GEREKMEZ" | "ISLENMEDI" | "BOS" | null;
export type SheetSatiri = {
  satirNo: number;
  donem: string | null;
  muvekkil: string | null;
  karsiTaraf: string | null;
  odeyen: string | null;
  dosyaNo: string | null;
  tutar: number | null;
  tarih: string | null;
  kanal: string | null;
  tur: string | null;
  objekt: Isaret;
  cari: Isaret;
  alanlar: [string, string][];
};
export type SheetSayfasi = { ad: string; donem: string | null; imza: string; satirlar: SheetSatiri[] };

// Okuma kuralı değişince artırılır; bütün sayfalar bir kez yeniden aktarılır.
// 2: "X" (gerekmez) ek sütunlarda korunur, aynı adlı iki sütun birbirinden ayrılır.
const OKUYUCU_SURUMU = "2";
const AYLAR = ["ocak", "subat", "mart", "nisan", "mayis", "haziran", "temmuz", "agustos", "eylul", "ekim", "kasim", "aralik"];

// "ARALIK 2026" ya da "2024 EYLÜL" -> 2026-12
export function donemOku(sayfaAdi: string): string | null {
  const s = sade(sayfaAdi);
  const yil = /\b(20\d{2})\b/.exec(s)?.[1];
  const ay = AYLAR.findIndex((a) => s.split(" ").includes(a));
  return yil && ay >= 0 ? `${yil}-${String(ay + 1).padStart(2, "0")}` : null;
}

type Alan = "muvekkil" | "karsiTaraf" | "odeyen" | "dosyaNo" | "tutar" | "tarih" | "kanal" | "tur" | "objekt" | "cari";
// Sıra önemlidir: ilk uyan sütun alınır.
const BASLIKLAR: Record<Alan, RegExp> = {
  muvekkil: /^(alacakli|alac|muvekkil)( muvekkil)?( unvani?)?$/,
  karsiTaraf: /^(kesideci borclu|borclu|karsi taraf)( .*)?$/,
  odeyen: /^(odeme yapan|odeyen|odemeyi gonderen)/,
  dosyaNo: /^(dosya no|icra no)/,
  tutar: /^(odeme tl|(gelen |net gelen )?tutari?)$/,
  tarih: /^(odeme tarihi|tahs? tar|tahsilat tarihi)/,
  kanal: /^(odeme kanali|ilgili banka)$/,
  tur: /^(odeme turu|odeme cesidi|tahsilatin turu)$/,
  objekt: /^objekt/,
  cari: /^cari( hesa.*|ye)$/,
};
// Çekirdek alanların başlıkları (müvekkil, tutar, tarih…); ekranda ayrıca "ek sütun" olarak gösterilmez.
export const cekirdekBaslikMi = (baslik: string) => Object.values(BASLIKLAR).some((r) => r.test(etiketSade(baslik)));
const etiketSade = (h: Hucre) => sade(metin(h).replace(/[^\p{L}\p{N}]+/gu, " "));
const BOS = /^(x+|✖|-|"|seçim yap|secim yap)$/i;

function metin(h: Hucre): string {
  if (h instanceof Date) return Number.isNaN(h.getTime()) ? "" : h.toISOString().slice(0, 10).split("-").reverse().join(".");
  if (typeof h === "number") return h.toLocaleString("tr-TR", { maximumFractionDigits: 2, useGrouping: false });
  return String(h ?? "").replace(/\s+/g, " ").trim();
}
const dolu = (h: Hucre) => {
  const m = metin(h);
  return m && !BOS.test(m) ? m : null;
};

function isaretOku(h: Hucre): Isaret {
  const m = metin(h);
  const s = sade(m);
  if (!m || s === "secim yap") return "BOS";
  if (/islenemi|islenemez/.test(s) || /^(x+|✖|❌)$/i.test(m)) return "GEREKMEZ";
  if (/islenmedi|hayir/.test(s)) return "ISLENMEDI";
  if (m.includes("✅") || /islendi|evet/.test(s)) return "ISLENDI";
  return "BOS";
}

function sutunlariBul(satir: Hucre[]): Partial<Record<Alan, number>> {
  const s: Partial<Record<Alan, number>> = {};
  satir.forEach((h, i) => {
    const e = etiketSade(h);
    if (!e) return;
    for (const a of Object.keys(BASLIKLAR) as Alan[]) if (s[a] === undefined && BASLIKLAR[a].test(e)) return void (s[a] = i);
  });
  return s;
}

export function sayfayiOku(ad: string, tablo: Hucre[][]): SheetSayfasi | null {
  let b = -1;
  let s: Partial<Record<Alan, number>> = {};
  for (let i = 0; i < Math.min(tablo.length, 10) && b < 0; i++) {
    s = sutunlariBul(tablo[i] ?? []);
    if (s.muvekkil !== undefined && s.tutar !== undefined && s.dosyaNo !== undefined) b = i;
  }
  if (b < 0) return null;
  const veri = tablo.slice(b + 1);
  // Son aylarda "tür" sütununun başlığı silinmiş; renkli tür etiketinden tanınır.
  if (s.tur === undefined) {
    const n = tablo[b].findIndex((h, i) => !etiketSade(h) && veri.some((r) => /^[🟩🟦🟥🟨🟪🟧🟫]/u.test(metin(r?.[i] ?? null))));
    if (n >= 0) s.tur = n;
  }
  const donem = donemOku(ad);
  const adlar: string[] = [];
  for (let j = 0; j < Math.min(Math.max(0, ...tablo.map((r) => r?.length ?? 0)), 60); j++) {
    const n = metin(tablo[b][j] ?? null) || `${j + 1}. sütun`;
    const kacinci = adlar.filter((x) => x === n || x.startsWith(`${n} (`)).length;
    adlar.push(kacinci ? `${n} (${kacinci + 1})` : n);
  }
  const ek = (h: Hucre) => dolu(h) ?? (/^(x+|✖)$/i.test(metin(h)) ? "X" : "");
  const al = (r: Hucre[], a: Alan) => (s[a] === undefined ? null : dolu(r[s[a]] ?? null));
  const satirlar: SheetSatiri[] = [];
  veri.forEach((r, i) => {
    if (!r) return;
    const muvekkil = al(r, "muvekkil");
    const karsiTaraf = al(r, "karsiTaraf");
    const ham = s.tutar === undefined ? null : (r[s.tutar] ?? null);
    const tutar = tutarOku(ham);
    const odeyen = al(r, "odeyen");
    if (!muvekkil && !karsiTaraf && !odeyen && tutar === null) return;
    // Başlık satırı sayfa ortasında yinelenmiş olabilir.
    if (muvekkil && BASLIKLAR.muvekkil.test(etiketSade(muvekkil))) return;
    const tarih = s.tarih === undefined ? null : (tarihOku(r[s.tarih] ?? null)?.tarih ?? null);
    satirlar.push({
      satirNo: b + 2 + i,
      donem: donem ?? tarih?.slice(0, 7) ?? null,
      muvekkil,
      karsiTaraf,
      odeyen,
      dosyaNo: al(r, "dosyaNo"),
      tutar,
      tarih,
      kanal: al(r, "kanal"),
      tur: al(r, "tur"),
      objekt: s.objekt === undefined ? null : isaretOku(r[s.objekt] ?? null),
      cari: s.cari === undefined ? null : isaretOku(r[s.cari] ?? null),
      alanlar: Array.from({ length: Math.min(r.length, 60) }, (_, j) => [adlar[j], ek(r[j] ?? null)] as [string, string]).filter((x) => x[1]),
    });
  });
  return { ad, donem, imza: createHash("sha1").update(OKUYUCU_SURUMU + JSON.stringify(satirlar)).digest("hex"), satirlar };
}

import type { AlanAdi, Esleme, OkumaSonucu, OkunanSatir } from "./tipler";

// Banka hesap hareketi listesini okuyan saf fonksiyonlar (veritabanına dokunmaz).
// Sütunlar başlık adından tanınır; banka sütunların sırasını değiştirse de çalışır.

export type Hucre = string | number | Date | null;

export const sade = (s: unknown) =>
  String(s ?? "")
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9+/-]+/g, " ")
    .trim();

// Sıra önemlidir: daha özel kalıp önce denenir. Her sütun tek alana, her alan tek sütuna gider.
const KALIPLAR: [AlanAdi, RegExp][] = [
  ["tarih", /^(islem|hareket|muhasebe|kayit)? ?tarihi?( saat(i)?)?$/],
  ["saat", /^(islem )?saati?$/],
  ["gelen", /^(alacak|gelen|giren|yatan)( tutari?| para| miktari?)?( tl| try)?$/],
  ["giden", /^(borc|giden|cikan|cekilen)( tutari?| para| miktari?)?( tl| try)?$/],
  ["yon", /^(b ?\/ ?a|a ?\/ ?b|borc ?\/ ?alacak|alacak ?\/ ?borc|\+ ?\/ ?-|yon|islem yonu)$/],
  ["tutar", /^(islem |hareket )?(tutari?|miktari?)( tl| try)?$/],
  ["gonderen", /^(gonderen|karsi (taraf|hesap)|alici ?\/ ?gonderen|gonderen ?\/ ?alici|odeyen|amir)( (ad(i)?|isim|ad(i)? soyad(i)?|hesap sahibi|unvan(i)?|ad(i)? soyad(i)? ?\/ ?unvan(i)?|adi unvani|bilgisi|kisi))?$/],
  ["aciklama", /^(islem |hareket )?(aciklama(si)?|detay(i)?|aciklamalar)$/],
  ["referans", /^((islem|dekont|fis|referans|makbuz|sorgu|sira) ?(no|numarasi)|referans|dekont)$/],
];

export function eslemeBul(basliklar: Hucre[]): Esleme {
  const e: Esleme = {};
  const kullanilan = new Set<number>();
  for (const [alan, kalip] of KALIPLAR) {
    const i = basliklar.findIndex((b, j) => !kullanilan.has(j) && kalip.test(sade(b)));
    if (i >= 0) {
      e[alan] = i;
      kullanilan.add(i);
    }
  }
  return e;
}

export const eslemeYeterli = (e: Esleme) => e.tarih !== undefined && (e.tutar !== undefined || e.gelen !== undefined);

// Başlık satırı: ilk 40 satırda en çok alanı tanınan satır (üstte hesap bilgileri olabilir).
export function baslikSatiriBul(satirlar: Hucre[][]): number {
  let enIyi = -1;
  let puan = 0;
  satirlar.slice(0, 40).forEach((s, i) => {
    const e = eslemeBul(s);
    const p = Object.keys(e).length + (eslemeYeterli(e) ? 10 : 0);
    if (p > puan) {
      puan = p;
      enIyi = i;
    }
  });
  if (enIyi >= 0) return enIyi;
  // Hiçbir başlık tanınmadı: en az 3 dolu hücresi olan ilk satır başlık sayılır, kullanıcı sütunları kendisi seçer.
  return satirlar.findIndex((s) => s.filter((h) => String(h ?? "").trim()).length >= 3);
}

export function tutarOku(ham: Hucre): number | null {
  if (typeof ham === "number") return Number.isFinite(ham) ? Math.round(ham * 100) / 100 : null;
  if (ham instanceof Date || ham === null) return null;
  const m = String(ham).replace(/\s|\u00a0/g, "").replace(/(TL|TRY|₺)/gi, "");
  if (!/^[(+-]?[\d.,]+[)+-]?$/.test(m) || !/\d/.test(m)) return null;
  const eksi = m.startsWith("-") || m.endsWith("-") || m.startsWith("(");
  let s = m.replace(/[^\d.,]/g, "");
  const nokta = s.lastIndexOf(".");
  const virgul = s.lastIndexOf(",");
  if (nokta >= 0 && virgul >= 0) s = virgul > nokta ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (virgul >= 0) s = /^\d{1,3}(,\d{3}){2,}$/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".");
  // "1.234" Türkçe yazımda bin iki yüz otuz dörttür.
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
  const n = Number(s);
  return Number.isFinite(n) ? Math.round((eksi ? -n : n) * 100) / 100 : null;
}

const iki = (n: number) => String(n).padStart(2, "0");

export function tarihOku(ham: Hucre): { tarih: string; saat: string | null } | null {
  if (typeof ham === "number") {
    // Excel seri tarihi (2000-2100 arası makul aralık)
    if (ham < 36526 || ham > 73050) return null;
    ham = new Date(Math.round((ham - 25569) * 86400) * 1000);
  }
  if (ham instanceof Date) {
    // Elle yazılmış bozuk yıllar (ör. 20232) tarih sayılmaz.
    if (Number.isNaN(ham.getTime()) || ham.getUTCFullYear() < 2000 || ham.getUTCFullYear() > 2100) return null;
    const saat = ham.getUTCHours() || ham.getUTCMinutes() ? `${iki(ham.getUTCHours())}:${iki(ham.getUTCMinutes())}` : null;
    return { tarih: ham.toISOString().slice(0, 10), saat };
  }
  const s = String(ham ?? "").trim();
  const a = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4}|\d{2})(?!\d)(?:\D+(\d{1,2})[:.](\d{2}))?/.exec(s);
  const b = /^(\d{4})-(\d{2})-(\d{2})(?:\D+(\d{1,2}):(\d{2}))?/.exec(s);
  const p = a ? [a[3].length === 2 ? `20${a[3]}` : a[3], a[2], a[1], a[4], a[5]] : b ? [b[1], b[2], b[3], b[4], b[5]] : null;
  if (!p) return null;
  const [y, ay, g] = [Number(p[0]), Number(p[1]), Number(p[2])];
  const t = new Date(Date.UTC(y, ay - 1, g));
  if (y < 2000 || y > 2100 || t.getUTCMonth() !== ay - 1 || t.getUTCDate() !== g) return null;
  return { tarih: t.toISOString().slice(0, 10), saat: p[3] ? `${iki(Number(p[3]))}:${p[4]}` : null };
}

function saatOku(ham: Hucre): string | null {
  if (ham instanceof Date) return `${iki(ham.getUTCHours())}:${iki(ham.getUTCMinutes())}`;
  if (typeof ham === "number" && ham >= 0 && ham < 1) {
    const dk = Math.round(ham * 1440);
    return `${iki(Math.floor(dk / 60) % 24)}:${iki(dk % 60)}`;
  }
  const m = /^(\d{1,2})[:.](\d{2})/.exec(String(ham ?? "").trim());
  return m ? `${iki(Number(m[1]))}:${m[2]}` : null;
}

const metin = (h: Hucre | undefined) => (h instanceof Date ? h.toISOString().slice(0, 10) : String(h ?? "").replace(/\s+/g, " ").trim()).slice(0, 1000) || null;

export function satirlariOku(satirlar: Hucre[][], baslik: number, e: Esleme): OkumaSonucu {
  const al = (s: Hucre[], a: AlanAdi): Hucre => (e[a] === undefined ? null : (s[e[a]] ?? null));
  const hepsi: { yon: number; satir: OkunanSatir; isaretli: boolean }[] = [];
  const okunamayan: OkumaSonucu["okunamayan"] = [];
  satirlar.slice(baslik + 1).forEach((s, i) => {
    if (!s.some((h) => String(h ?? "").trim())) return;
    const t = tarihOku(al(s, "tarih"));
    let tutar: number | null = null;
    let yon = 0;
    let isaretli = false;
    if (e.gelen !== undefined) {
      const gelen = tutarOku(al(s, "gelen"));
      const giden = tutarOku(al(s, "giden"));
      if (gelen) [tutar, yon, isaretli] = [Math.abs(gelen), 1, true];
      else if (giden) [tutar, yon, isaretli] = [Math.abs(giden), -1, true];
      else if (gelen === 0 || giden === 0) [tutar, yon, isaretli] = [0, 0, true];
    }
    if (tutar === null && e.tutar !== undefined) {
      const n = tutarOku(al(s, "tutar"));
      if (n !== null) {
        tutar = Math.abs(n);
        yon = Math.sign(n);
        const y = sade(al(s, "yon"));
        if (/^(a|alacak|\+|gelen|giris)$/.test(y)) [yon, isaretli] = [1, true];
        else if (/^(b|borc|-|giden|cikis)$/.test(y)) [yon, isaretli] = [-1, true];
        else if (n < 0) isaretli = true;
      }
    }
    if (!t || tutar === null) {
      // Alt toplam, dipnot gibi satırlar tarih ve tutarı birlikte taşımaz; yine de kullanıcıya sayısı bildirilir.
      okunamayan.push({ satir: baslik + i + 2, metin: s.map((h) => metin(h)).filter(Boolean).join(" | ").slice(0, 160) });
      return;
    }
    hepsi.push({
      yon,
      isaretli,
      satir: { tarih: t.tarih, saat: saatOku(al(s, "saat")) ?? t.saat, tutar, gonderen: metin(al(s, "gonderen")), aciklama: metin(al(s, "aciklama")), referans: metin(al(s, "referans")) },
    });
  });
  const tarihler = hepsi.map((h) => h.satir.tarih).sort();
  const gelenler = hepsi.filter((h) => h.yon > 0).map((h) => h.satir);
  return {
    gelenler,
    cikanSayisi: hepsi.length - gelenler.length,
    okunamayan,
    ilkTarih: tarihler[0] ?? null,
    sonTarih: tarihler.at(-1) ?? null,
    yonBilinmiyor: gelenler.length > 0 && !hepsi.some((h) => h.isaretli),
  };
}

export const baslikImzasi = (basliklar: Hucre[]) => basliklar.map(sade).join("|").slice(0, 500);

// Aynı satır iki kez yazılmasın: aynı dosya ya da günleri çakışan iki liste yüklenince iz aynı çıkar.
// Aynı gün birebir aynı iki ödeme gerçekten varsa sıra numarası onları ayırır.
export function izleriUret(hesapId: string, satirlar: OkunanSatir[]): string[] {
  const say = new Map<string, number>();
  return satirlar.map((s) => {
    const k = [hesapId, s.tarih, s.saat ?? "", s.tutar.toFixed(2), sade(s.gonderen), sade(s.aciklama), sade(s.referans)].join("|");
    const n = (say.get(k) ?? 0) + 1;
    say.set(k, n);
    return `${k}|${n}`;
  });
}

// CSV / sekmeli metin ve "xls" uzantılı HTML tablo dosyaları (bankaların bir kısmı böyle verir).
export function metinTablosunuOku(ham: string): Hucre[][] {
  if (/<table/i.test(ham)) {
    const coz = (s: string) =>
      s.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").trim();
    return [...ham.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map((r) => [...r[0].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => coz(c[1])));
  }
  const ilk = ham.split(/\r?\n/).slice(0, 40).join("\n");
  const ayrac = ["\t", ";", ","].map((a) => [a, ilk.split(a).length] as const).sort((x, y) => y[1] - x[1])[0][0];
  const satirlar: Hucre[][] = [];
  let satir: string[] = [];
  let h = "";
  let tirnak = false;
  for (let i = 0; i < ham.length; i++) {
    const c = ham[i];
    if (tirnak) {
      if (c === '"' && ham[i + 1] === '"') {
        h += '"';
        i++;
      } else if (c === '"') tirnak = false;
      else h += c;
    } else if (c === '"' && h === "") tirnak = true;
    else if (c === ayrac) {
      satir.push(h);
      h = "";
    } else if (c === "\n") {
      satirlar.push([...satir, h.replace(/\r$/, "")]);
      satir = [];
      h = "";
    } else h += c;
  }
  if (h || satir.length) satirlar.push([...satir, h]);
  return satirlar;
}

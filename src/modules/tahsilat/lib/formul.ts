// Tahsilat Tablosu'nun formül motoru (Türkçe ve İngilizce Excel adları). Veritabanına ve ekrana dokunmaz.
// Hücre başvurusu ekranda A1 biçimindedir; kayıtta {sütun@satır} olarak saklanır, böylece satır kayınca bozulmaz.

export type FDeger = number | string;
export type Bakis = { hucre: (satir: number, sutun: number) => FDeger };

export const harf = (i: number): string => (i < 26 ? "" : harf(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26));
export const harftenSira = (h: string) => [...h].reduce((t, c) => t * 26 + c.charCodeAt(0) - 64, 0) - 1;
export const formulMu = (v: unknown): v is string => typeof v === "string" && v.length > 1 && v[0] === "=";
export const HATA = "#HATA";

const ISLEVLER: Record<string, string> = {
  TOPLA: "TOPLA", SUM: "TOPLA", ORTALAMA: "ORTALAMA", AVERAGE: "ORTALAMA", MİN: "MIN", MIN: "MIN", MAK: "MAK", MAX: "MAK",
  SAY: "SAY", COUNT: "SAY", "BAĞ_DEĞ_DOLU_SAY": "DOLUSAY", COUNTA: "DOLUSAY", EĞER: "EGER", IF: "EGER", YUVARLA: "YUVARLA", ROUND: "YUVARLA",
  MUTLAK: "MUTLAK", ABS: "MUTLAK", ETOPLA: "ETOPLA", SUMIF: "ETOPLA", EĞERSAY: "EGERSAY", COUNTIF: "EGERSAY",
};
type Parca = { t: "sayi"; v: number } | { t: "metin"; v: string } | { t: "hucre"; r: number; c: number } | { t: "ad"; v: string } | { t: "op"; v: string };

function parcala(f: string): Parca[] {
  const p: Parca[] = [];
  let s = f;
  const al = (r: RegExp) => {
    const m = r.exec(s);
    if (m) s = s.slice(m[0].length);
    return m;
  };
  while (s) {
    if (al(/^\s+/)) continue;
    let m = al(/^"((?:[^"]|"")*)"/);
    if (m) {
      p.push({ t: "metin", v: m[1].replace(/""/g, '"') });
      continue;
    }
    m = al(/^\d+(?:[.,]\d+)?/);
    if (m) {
      p.push({ t: "sayi", v: Number(m[0].replace(",", ".")) });
      continue;
    }
    m = al(/^\$?([A-Za-z]{1,2})\$?(\d{1,5})(?![\p{L}\d_(])/u);
    if (m) {
      p.push({ t: "hucre", r: Number(m[2]) - 1, c: harftenSira(m[1].toLocaleUpperCase("en-US")) });
      continue;
    }
    m = al(/^[\p{L}_]+/u);
    if (m) {
      const ad = ISLEVLER[m[0].toLocaleUpperCase("tr-TR")] ?? ISLEVLER[m[0].toUpperCase()];
      if (!ad) throw new Error("işlev");
      p.push({ t: "ad", v: ad });
      continue;
    }
    m = al(/^(<=|>=|<>|[-+*/^()=<>;:&%])/);
    if (!m) throw new Error("karakter");
    p.push({ t: "op", v: m[0] });
  }
  return p;
}

export const sayiya = (v: FDeger): number => (typeof v === "number" ? v : 0);
const kesinSayi = (v: FDeger): number => {
  if (v === "") return 0;
  if (typeof v !== "number") throw new Error("metin");
  return v;
};
const kucuk = (v: FDeger) => String(v).toLocaleLowerCase("tr-TR").trim();
function karsilastir(a: FDeger, op: string, b: FDeger): boolean {
  const [x, y] = typeof a === "number" || typeof b === "number" ? [a === "" ? 0 : a, b === "" ? 0 : b] : [kucuk(a), kucuk(b)];
  if (op === "=") return x === y;
  if (op === "<>") return x !== y;
  if (typeof x !== typeof y) return false;
  return op === "<" ? x < y : op === ">" ? x > y : op === "<=" ? x <= y : x >= y;
}
// ETOPLA / EĞERSAY ölçütü: 100, ">100", "vakıf", "*yapı*"
function olcut(o: FDeger): (v: FDeger) => boolean {
  if (typeof o === "number") return (v) => v === o;
  const m = /^(<=|>=|<>|=|<|>)?(.*)$/.exec(o.trim())!;
  const n = m[2].trim() !== "" && /^-?[\d.]*,?\d+$/.test(m[2].trim()) ? Number(m[2].trim().replace(/\./g, "").replace(",", ".")) : null;
  if (n !== null) return (v) => typeof v === "number" && karsilastir(v, m[1] ?? "=", n);
  if (m[2].includes("*")) {
    const r = new RegExp(`^${kucuk(m[2]).split("*").map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`);
    return (v) => r.test(kucuk(v)) !== (m[1] === "<>");
  }
  return (v) => karsilastir(v, m[1] ?? "=", m[2]);
}

export function hesapla(formul: string, bakis: Bakis): FDeger {
  const p = parcala(formul.slice(1));
  let i = 0;
  const op = (...v: string[]) => p[i]?.t === "op" && v.includes((p[i] as { v: string }).v) && ((i += 1), (p[i - 1] as { v: string }).v);
  const bekle = (v: string) => {
    if (!op(v)) throw new Error("yazım");
  };
  // Alan (A1:B3) yalnız işlev içinde geçer.
  const alan = (): FDeger[] => {
    const a = p[i];
    const b = p[i + 2];
    const iki = p[i + 1];
    if (a?.t === "hucre" && b?.t === "hucre" && iki?.t === "op" && iki.v === ":") {
      i += 3;
      const l: FDeger[] = [];
      for (let r = Math.min(a.r, b.r); r <= Math.max(a.r, b.r); r++) for (let k = Math.min(a.c, b.c); k <= Math.max(a.c, b.c); k++) l.push(bakis.hucre(r, k));
      return l;
    }
    return [karsi()];
  };
  const islev = (ad: string): FDeger => {
    bekle("(");
    const g: FDeger[][] = [];
    if (!op(")")) {
      do g.push(alan());
      while (op(";"));
      bekle(")");
    }
    const tek = (n: number): FDeger => {
      if (g[n]?.length !== 1) throw new Error("eksik");
      return g[n][0];
    };
    const sayilar = g.flat().filter((v): v is number => typeof v === "number");
    switch (ad) {
      case "TOPLA":
        return sayilar.reduce((t, v) => t + v, 0);
      case "ORTALAMA":
        if (!sayilar.length) throw new Error("boş");
        return sayilar.reduce((t, v) => t + v, 0) / sayilar.length;
      case "MIN":
        return sayilar.reduce((t, v) => Math.min(t, v), sayilar[0] ?? 0);
      case "MAK":
        return sayilar.reduce((t, v) => Math.max(t, v), sayilar[0] ?? 0);
      case "SAY":
        return sayilar.length;
      case "DOLUSAY":
        return g.flat().filter((v) => v !== "").length;
      case "MUTLAK":
        return Math.abs(kesinSayi(tek(0)));
      case "YUVARLA": {
        const k = 10 ** (g.length > 1 ? kesinSayi(tek(1)) : 0);
        const v = kesinSayi(tek(0));
        return (Math.sign(v) * Math.round(Math.abs(v) * k + 1e-9)) / k;
      }
      case "EGER":
        return tek(0) ? tek(1) : g.length > 2 ? tek(2) : 0;
      case "EGERSAY":
        return (g[0] ?? []).filter(olcut(tek(1))).length;
      default: {
        const uy = olcut(tek(1));
        const t = g[2] ?? g[0];
        return g[0].reduce<number>((s, v, n) => s + (uy(v) ? sayiya(t[n] ?? 0) : 0), 0);
      }
    }
  };
  const birim = (): FDeger => {
    if (op("-")) return -kesinSayi(birim());
    if (op("+")) return birim();
    if (op("(")) {
      const v = karsi();
      bekle(")");
      return v;
    }
    const x = p[i++];
    if (!x || x.t === "op") throw new Error("yazım");
    if (x.t === "ad") return islev(x.v);
    return x.t === "hucre" ? bakis.hucre(x.r, x.c) : x.v;
  };
  const yuzde = (): FDeger => {
    let v = birim();
    while (op("%")) v = kesinSayi(v) / 100;
    return v;
  };
  const us = (): FDeger => {
    const v = yuzde();
    return op("^") ? kesinSayi(v) ** kesinSayi(us()) : v;
  };
  const carpim = (): FDeger => {
    let v = us();
    for (let o = op("*", "/"); o; o = op("*", "/")) {
      const b = kesinSayi(us());
      if (o === "/" && b === 0) throw new Error("sıfır");
      v = o === "*" ? kesinSayi(v) * b : kesinSayi(v) / b;
    }
    return v;
  };
  const toplam = (): FDeger => {
    let v = carpim();
    for (let o = op("+", "-"); o; o = op("+", "-")) {
      const b = kesinSayi(carpim());
      v = o === "+" ? kesinSayi(v) + b : kesinSayi(v) - b;
    }
    return v;
  };
  const birlestir = (): FDeger => {
    let v = toplam();
    while (op("&")) v = String(v) + String(toplam());
    return v;
  };
  function karsi(): FDeger {
    const v = birlestir();
    const o = op("=", "<>", "<=", ">=", "<", ">");
    return o ? (karsilastir(v, o, birlestir()) ? 1 : 0) : v;
  }
  const v = karsi();
  if (i < p.length) throw new Error("yazım");
  if (typeof v === "number" && !Number.isFinite(v)) throw new Error("sayı");
  // Kayan nokta artığı (0,1+0,2) kuruş hesabını bozmasın.
  return typeof v === "number" ? Math.round(v * 1e8) / 1e8 : v;
}

const BASVURU = /"(?:[^"]|"")*"|(\$?)([A-Za-z]{1,2})(\$?)(\d{1,5})(?![\p{L}\d_(])/gu;
const SAKLI = /"(?:[^"]|"")*"|\{(\$?)([^@{}]+)@(\$?)([^@{}]+)\}/g;

// Ekrandaki A1 yazımını kalıcı başvuruya çevirir; tabloda olmayan hücre #HATA verir diye olduğu gibi kalır.
export const kalici = (f: string, sutun: (i: number) => string | undefined, satir: (i: number) => string | undefined) =>
  f.replace(BASVURU, (m, d1: string | undefined, h: string | undefined, d2: string, n: string, konum: number, tum: string) => {
    if (h === undefined || /[\p{L}\d_]/u.test(tum[konum - 1] ?? "")) return m;
    const [k, s] = [sutun(harftenSira(h.toLocaleUpperCase("en-US"))), satir(Number(n) - 1)];
    return k && s ? `{${d1}${k}@${d2}${s}}` : m;
  });
export const gorunen = (f: string, sutun: (k: string) => number, satir: (id: string) => number) =>
  f.replace(SAKLI, (m, d1: string | undefined, k: string, d2: string, id: string) => {
    if (d1 === undefined) return m;
    const [c, r] = [sutun(k), satir(id)];
    return c < 0 || r < 0 ? HATA : `${d1}${harf(c)}${d2}${r + 1}`;
  });
// Kopyalanan formülde $ ile sabitlenmemiş başvurular, Excel'deki gibi kopyalandığı yere göre kayar.
export const kaydir = (f: string, dr: number, dc: number) =>
  f.replace(BASVURU, (m, d1: string | undefined, h: string | undefined, d2: string, n: string, konum: number, tum: string) => {
    if (h === undefined || /[\p{L}\d_]/u.test(tum[konum - 1] ?? "")) return m;
    const c = harftenSira(h.toLocaleUpperCase("en-US")) + (d1 ? 0 : dc);
    const r = Number(n) + (d2 ? 0 : dr);
    return c < 0 || r < 1 ? HATA : `${d1}${harf(c)}${d2}${r}`;
  });

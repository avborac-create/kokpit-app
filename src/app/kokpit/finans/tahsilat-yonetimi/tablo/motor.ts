import { formulMu, gorunen, hesapla, HATA, kalici, type FDeger } from "@/modules/tahsilat/lib/formul";
import { sade, tarihOku, tutarOku } from "@/modules/tahsilat/lib/oku";
import { DAGILIM, ISARETLER, mecraBul, type Deger, type Mecra, type Sutun } from "@/modules/tahsilat/lib/tablo-sutunlari";

// Excel düzeninin hesap ve gösterim motoru. Ekrana ve sunucuya dokunmaz.

export type GridSatir = {
  id: string;
  // Hücrelerin geçerli değerleri ve Kokpit'te düzeltilmiş hücrelerin kaynaktaki özgün değerleri
  v: Record<string, Deger>;
  a: Record<string, Deger>;
  // S: Google Sheets, K: Kokpit'teki gelen para, Y: tabloda eklenen
  t: "S" | "K" | "Y";
  donem: string | null;
  yer: string | null;
  bagli: string | null;
  cift: boolean;
  mecra: Mecra;
  // Kokpit kaydından gelen, burada değiştirilemeyen sütunlar
  kilit: string[];
};
export type Secenekler = { kanal: string[]; odemeTuru: string[] };

export const sayiYaz = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 });
const tarihYaz = (t: string) => (/^\d{4}-\d{2}-\d{2}$/.test(t) ? t.split("-").reverse().join(".") : t);
export const isaretAdi = (v: Deger) => ISARETLER.find(([k]) => k === v)?.[1] ?? "";
export const degerYaz = (s: Sutun | undefined, v: Deger | null | undefined): string => {
  if (v === null || v === undefined || v === "") return "";
  if (typeof v === "number") return sayiYaz(v);
  if (s?.k === "objekt" || s?.k === "cari") return isaretAdi(v);
  return s?.tip === "tarih" ? tarihYaz(v) : v;
};
export const sayisal = (s: Sutun) => s.tip === "sayi" || s.tip === "hesap";

export class Motor {
  private onbellek = new Map<number, FDeger | null>();
  private yigin = new Set<number>();
  private satirNo: Map<string, number>;
  private sutunNo: Map<string, number>;
  constructor(
    readonly satirlar: GridSatir[],
    readonly sutunlar: Sutun[],
  ) {
    this.satirNo = new Map(satirlar.map((s, i) => [s.id, i]));
    this.sutunNo = new Map(sutunlar.map((s, i) => [s.k, i]));
  }
  sutunSirasi = (k: string) => this.sutunNo.get(k) ?? -1;
  satirSirasi = (id: string) => this.satirNo.get(id) ?? -1;
  // Tabloda yazılı ham içerik (formül ekrandaki A1 yazımıyla)
  ham(r: number, c: number): string {
    const s = this.sutunlar[c];
    const v = this.satirlar[r]?.v[s.k];
    if (formulMu(v)) return gorunen(v, this.sutunSirasi, this.satirSirasi);
    if (typeof v === "number") return String(v).replace(".", ",");
    return degerYaz(s, v);
  }
  // Hesaplanmış değer; hatalıysa null
  deger(r: number, c: number): FDeger | null {
    const k = r * 1000 + c;
    const o = this.onbellek.get(k);
    if (o !== undefined) return o;
    if (this.yigin.has(k)) return null;
    this.yigin.add(k);
    let d: FDeger | null;
    try {
      d = this.hesap(r, c);
    } catch {
      d = null;
    }
    this.yigin.delete(k);
    this.onbellek.set(k, d);
    return d;
  }
  private hesap(r: number, c: number): FDeger | null {
    const s = this.sutunlar[c];
    const satir = this.satirlar[r];
    if (!s || !satir) return null;
    if (s.tip === "hesap") {
      const tutar = this.deger(r, this.sutunSirasi("tutar"));
      if (typeof tutar !== "number") return "";
      let t = Math.round(tutar * 100);
      for (const k of DAGILIM) {
        const x = this.deger(r, this.sutunSirasi(k));
        if (x === null) return null;
        if (typeof x === "number") t -= Math.round(x * 100);
      }
      return t / 100;
    }
    const v = satir.v[s.k];
    if (v === undefined || v === "") return "";
    if (!formulMu(v)) return typeof v === "number" ? v : degerYaz(s, v);
    return hesapla(gorunen(v, this.sutunSirasi, this.satirSirasi), {
      hucre: (y, x) => {
        const d = this.deger(y, x);
        if (d === null) throw new Error("hata");
        return d;
      },
    });
  }
  goster(r: number, c: number): string {
    const d = this.deger(r, c);
    return d === null ? HATA : typeof d === "number" ? sayiYaz(d) : d;
  }
  sayi(r: number, c: number): number {
    const d = this.deger(r, c);
    return typeof d === "number" ? d : 0;
  }
  // Hiçbir adı olmayan satır, Sheet'teki ara toplam satırı olabilir; toplama katılmaz.
  adli(r: number): boolean {
    const v = this.satirlar[r]?.v;
    return !!v && !!(v.muvekkil || v.karsiTaraf || v.odeyen);
  }
  toplam(satirlar: number[], c: number): number {
    return satirlar.reduce((t, r) => (this.adli(r) ? t + Math.round(this.sayi(r, c) * 100) : t), 0) / 100;
  }
  mecra(r: number): Mecra {
    const s = this.satirlar[r];
    return s.t === "K" ? s.mecra : mecraBul((s.v.kanal as string) ?? null) === "BELIRSIZ" ? s.mecra : mecraBul(s.v.kanal as string);
  }
  siralamaAnahtari(r: number, c: number): FDeger {
    const s = this.sutunlar[c];
    if (s.tip === "tarih") return String(this.satirlar[r].v[s.k] ?? "");
    return this.deger(r, c) ?? "";
  }

  // Kullanıcının yazdığı metni sütunun değerine çevirir. Çevrilemezse hata metni döner.
  cevir(r: number, c: number, metin: string, sec: Secenekler, serbest = false): { v: Deger } | { hata: string } {
    const s = this.sutunlar[c];
    const m = metin.trim();
    const satir = this.satirlar[r];
    if (!s || !satir) return { hata: "Tablonun dışına yazılamaz." };
    if (s.tip === "hesap") return { hata: "Fark kendiliğinden hesaplanır." };
    if (satir.kilit.includes(s.k)) return { hata: `${s.ad} bu satırda Gelen Paralar ekranından düzeltilir.` };
    if (m === "") return { v: "" };
    if (formulMu(m) && s.tip === "sayi") {
      const f = kalici(m, (i) => this.sutunlar[i]?.k, (i) => this.satirlar[i]?.id);
      if (s.k !== "tutar") return { v: f };
      // Tutar kasaya ve müvekkil hesabına girdiği için formülün sonucu yazılır.
      try {
        const d = hesapla(m, {
          hucre: (y, x) => {
            const e = y === r && x === c ? null : this.deger(y, x);
            if (e === null) throw new Error("hata");
            return e;
          },
        });
        return typeof d === "number" ? { v: Math.round(d * 100) / 100 } : { hata: "Formülün sonucu sayı değil." };
      } catch {
        return { hata: "Formül hesaplanamadı." };
      }
    }
    if (s.tip === "sayi") {
      const n = tutarOku(m);
      if (n !== null) return { v: n };
      if (/^x$/i.test(m) && s.k !== "tutar") return { v: "X" };
      return { hata: `${s.ad} sütununa sayı yazın.` };
    }
    if (s.tip === "tarih") {
      const yil = (satir.donem ?? new Date().toISOString()).slice(0, 4);
      const g = /^(\d{1,2})[./-](\d{1,2})$/.exec(m);
      const t = tarihOku(g ? `${g[1]}.${g[2]}.${yil}` : m)?.tarih;
      return t ? { v: t } : { hata: "Tarihi 05.12.2026 gibi yazın." };
    }
    if (s.k === "objekt" || s.k === "cari") {
      const es = ISARETLER.find(([k, ad]) => sade(ad) === sade(m) || k === m);
      return es ? { v: es[0] } : { hata: `${s.ad} için listeden seçin: İşlendi, İşlenmedi, Gerekmez.` };
    }
    if (s.k === "kanal" || s.k === "odemeTuru") {
      const es = sec[s.k].find((x) => sade(x) === sade(m)) ?? (satir.v[s.k] === m ? m : undefined);
      if (es) return { v: es };
      return serbest ? { v: m } : { hata: `“${m}” ${s.ad} listesinde yok. Hücreye çift tıklayıp listeden seçin ya da yeni değer ekleyin.` };
    }
    return { v: m };
  }
}

// Yazının yaklaşık genişliği (px, 14 px punto). Sütunlar içeriğe göre açılır, veri kesilmez.
export function metinEni(m: string): number {
  let t = 0;
  for (const h of m) t += /[mwMW]/.test(h) ? 13 : /[A-ZÇĞİÖŞÜMW@🟩🟦🟥🟨🟪]/u.test(h) ? 10.4 : /[0-9a-zçğöşü]/.test(h) ? 7.7 : 5;
  return t;
}

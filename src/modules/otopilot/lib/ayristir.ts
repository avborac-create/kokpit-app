import type { KalemTuru, OtopilotDosya, OtopilotKalem } from "./tipler";

// Saf (veritabanına dokunmayan) Excel ayrıştırıcı: UYAP "Ödeme İşlemlerim" satırlarını
// dosya bazında toplar. Sütunlar başlık adından bulunur; sıraları değişse de çalışır.

export type HamSatir = Record<string, unknown>;

const BASLIK_ESLEME: Record<string, string> = {
  "dosya no": "dosyaNo",
  "birim adi": "birim",
  "birim adı": "birim",
  "dosya turu": "dosyaTuru",
  "dosya türü": "dosyaTuru",
  "odeme tutari": "tutar",
  "ödeme tutarı": "tutar",
  "islem turu": "islemTuru",
  "işlem türü": "islemTuru",
  "aciklama": "vekil",
  "açıklama": "vekil",
  "taraf bilgisi": "taraf",
  "islem tarihi": "tarih",
  "işlem tarihi": "tarih",
};

export function baslikAnahtari(baslik: unknown): string | null {
  const k = String(baslik ?? "").trim().toLocaleLowerCase("tr-TR");
  return BASLIK_ESLEME[k] ?? null;
}

export function trBuyuk(s: string): string {
  return s.replace(/\s+/g, " ").trim().toLocaleUpperCase("tr-TR");
}

// "17.12.2026 20:02" (Türkiye saati) -> ISO UTC
export function uyapTarihiniCevir(ham: unknown): string | null {
  if (ham instanceof Date && !Number.isNaN(ham.getTime())) return ham.toISOString();
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/.exec(String(ham ?? "").trim());
  if (!m) return null;
  const [, g, a, y, s = "0", d = "0"] = m;
  const t = new Date(Date.UTC(Number(y), Number(a) - 1, Number(g), Number(s) - 3, Number(d)));
  return Number.isNaN(t.getTime()) ? null : t.toISOString();
}

export function tutariCevir(ham: unknown): number | null {
  if (typeof ham === "number") return Number.isFinite(ham) ? Math.round(ham * 100) / 100 : null;
  const s = String(ham ?? "").replace(/[^\d,.-]/g, "");
  if (!s) return null;
  // "1.234,56" (TR) ya da "1234.56"
  const n = s.includes(",") ? Number(s.replace(/\./g, "").replace(",", ".")) : Number(s);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

// "AD SOYAD - DAVACI KURUM   - DAVALI " ya da ters sıra. Her parça "ad - ROL" biçimindedir;
// roller bilinen kelimelerden tanınır, böylece adların içindeki tireler bölmeyi bozmaz.
const TARAF_ROLLERI = "DAVACI|DAVALI|BORÇLU VE MÜFLİS|BORÇLU|ALACAKLI|ÜÇÜNCÜ ŞAHIS|ARACIKISIKURUM|MÜDAHİL|KATILAN|SANIK|MÜŞTEKİ";

export function tarafBilgisiniAyir(ham: string): { ad: string; rol: string }[] {
  const metin = ham.replace(/\s+/g, " ").trim();
  const re = new RegExp(`(.+?)\\s+-\\s+(${TARAF_ROLLERI})(?=\\s|$)`, "gu");
  const sonuc: { ad: string; rol: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(metin)) !== null) sonuc.push({ ad: m[1].trim(), rol: m[2].trim() });
  return sonuc;
}

export function kalemTuru(islemTuru: string): KalemTuru {
  const t = trBuyuk(islemTuru);
  if (t === "HARÇ" || t === "HARC") return "HARC";
  if (t === "MASRAF") return "MASRAF";
  return "DIGER";
}

export function dosyalaraTopla(satirlar: HamSatir[]): { dosyalar: OtopilotDosya[]; atlanan: number } {
  const harita = new Map<string, OtopilotDosya>();
  const gorulen = new Set<string>();
  let atlanan = 0;
  for (const s of satirlar) {
    const dosyaNo = String(s.dosyaNo ?? "").trim();
    const birim = String(s.birim ?? "").replace(/\s+/g, " ").trim();
    const tutar = tutariCevir(s.tutar);
    const tarih = uyapTarihiniCevir(s.tarih);
    if (!dosyaNo || !birim || tutar === null || !tarih) {
      atlanan++;
      continue;
    }
    const tur = kalemTuru(String(s.islemTuru ?? ""));
    // Aynı Excel iki kez yüklense ya da satır tekrar etse çift sayılmasın
    const iz = [birim, dosyaNo, tur, tutar, tarih].join("|");
    if (gorulen.has(iz)) continue;
    gorulen.add(iz);

    const anahtar = `${birim}|${dosyaNo}`;
    let d = harita.get(anahtar);
    if (!d) {
      const dosyaTuru = String(s.dosyaTuru ?? "").trim();
      const taraflar = tarafBilgisiniAyir(String(s.taraf ?? ""));
      const davaci = taraflar.filter((t) => t.rol === "DAVACI").map((t) => t.ad);
      const davali = taraflar.filter((t) => t.rol === "DAVALI").map((t) => t.ad);
      const digerTaraflar = taraflar.filter((t) => t.rol !== "DAVACI" && t.rol !== "DAVALI").map((t) => `${t.ad} (${t.rol.toLocaleLowerCase("tr-TR")})`);
      d = { anahtar, birim, dosyaNo, dosyaTuru, davaMi: /dava/i.test(dosyaTuru) && /mahkeme/i.test(birim), davaci, davali, digerTaraflar, kalemler: [] };
      harita.set(anahtar, d);
    }
    const kalem: OtopilotKalem = { tur, tutar, tarih, vekil: String(s.vekil ?? "").trim() };
    d.kalemler.push(kalem);
  }
  return { dosyalar: [...harita.values()], atlanan };
}

// "Ankara 13. İdare Mahkemesi" -> { adliye, tur, sira }
export function birimiAyir(birim: string, turler: string[], adliyeler: readonly string[]): { adliye: string; tur: string; sira: number | null } | null {
  const b = birim.replace(/\s+/g, " ").trim();
  const tur = [...turler].sort((x, y) => y.length - x.length).find((t) => b.toLocaleLowerCase("tr-TR").endsWith(t.toLocaleLowerCase("tr-TR")));
  if (!tur) return null;
  const bas = b.slice(0, b.length - tur.length).trim();
  const m = /^(.*?)(?:\s+(\d{1,3})\.)?$/.exec(bas);
  if (!m) return null;
  const adliyeHam = m[1].trim();
  const adliye = adliyeler.find((a) => a.toLocaleLowerCase("tr-TR") === adliyeHam.toLocaleLowerCase("tr-TR"));
  if (!adliye) return null;
  return { adliye, tur, sira: m[2] ? Number(m[2]) : null };
}

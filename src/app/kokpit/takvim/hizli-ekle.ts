import { AY_ADLARI, gunEkle, type OgeTuru, type TakvimKodu } from "./tipler";

// Hızlı ekleme: "Yarın 10:00 müvekkil görüşmesi" gibi tek satırı tarih, saat ve başlığa ayırır.
// Saf işlev (ekran ve sunucu bağımsız); anlaşılamayan kısım başlıkta kalır, hiçbir şey uydurulmaz.
export type HizliSonuc = { baslik: string; tarih: string; saat: string | null; tur: OgeTuru; takvim: TakvimKodu };

const GUNLER = ["pazartesi", "salı", "çarşamba", "perşembe", "cuma", "cumartesi", "pazar"];

function kucuk(s: string) {
  return s.toLocaleLowerCase("tr");
}
const iki = (n: number) => String(n).padStart(2, "0");

export function hizliAyristir(girdi: string, bugun: string): HizliSonuc | null {
  let kalan = ` ${girdi.trim()} `;
  if (!girdi.trim()) return null;
  let tarih: string | null = null;
  let saat: string | null = null;

  const sil = (m: RegExpMatchArray) => {
    kalan = kalan.slice(0, m.index) + " " + kalan.slice((m.index ?? 0) + m[0].length);
  };

  // Saat: 10:30 ya da "saat 10"
  const s1 = kalan.match(/(?<![\d.])([01]?\d|2[0-3]):([0-5]\d)(?!\d)/);
  const s2 = kalan.match(/\bsaat\s+([01]?\d|2[0-3])\b/i);
  if (s1) {
    saat = `${iki(Number(s1[1]))}:${s1[2]}`;
    sil(s1);
  } else if (s2) {
    saat = `${iki(Number(s2[1]))}:00`;
    sil(s2);
  }

  const dusuk = kucuk(kalan);
  const dene = (kalip: RegExp) => {
    const m = dusuk.match(kalip);
    if (!m) return null;
    // aynı konumu özgün metinden de sil (küçük harfe çevirme uzunluğu değiştirmez)
    kalan = kalan.slice(0, m.index) + " " + kalan.slice((m.index ?? 0) + m[0].length);
    return m;
  };

  if (dene(/(?<![\p{L}])bugün(?![\p{L}])/u)) tarih = bugun;
  else if (dene(/(?<![\p{L}])yarın(?![\p{L}])/u)) tarih = gunEkle(bugun, 1);
  else if (dene(/(?<![\p{L}])(öbür gün|ertesi gün)(?![\p{L}])/u)) tarih = gunEkle(bugun, 2);
  else {
    const d = dusuk.match(/(?<![\d.])(\d{1,2})[./](\d{1,2})(?:[./](\d{4}))?(?![\d])/);
    if (d) {
      const yil = d[3] ? Number(d[3]) : Number(bugun.slice(0, 4));
      let t = `${yil}-${iki(Number(d[2]))}-${iki(Number(d[1]))}`;
      if (!d[3] && t < bugun) t = `${yil + 1}-${iki(Number(d[2]))}-${iki(Number(d[1]))}`;
      if (Number(d[2]) >= 1 && Number(d[2]) <= 12 && Number(d[1]) >= 1 && Number(d[1]) <= 31) {
        tarih = t;
        kalan = kalan.slice(0, d.index) + " " + kalan.slice((d.index ?? 0) + d[0].length);
      }
    }
    if (!tarih) {
      const ayAdi = AY_ADLARI.map(kucuk).join("|");
      const m = dusuk.match(new RegExp(`(?<![\\d])(\\d{1,2})\\s+(${ayAdi})(?![\\p{L}])`, "u"));
      if (m) {
        const ay = AY_ADLARI.map(kucuk).indexOf(m[2]) + 1;
        const yil = Number(bugun.slice(0, 4));
        let t = `${yil}-${iki(ay)}-${iki(Number(m[1]))}`;
        if (t < bugun) t = `${yil + 1}-${iki(ay)}-${iki(Number(m[1]))}`;
        tarih = t;
        kalan = kalan.slice(0, m.index) + " " + kalan.slice((m.index ?? 0) + m[0].length);
      }
    }
    if (!tarih) {
      const gm = dusuk.match(new RegExp(`(?<![\\p{L}])(${GUNLER.join("|")})(?![\\p{L}])`, "u"));
      if (gm) {
        const hedef = GUNLER.indexOf(gm[1]);
        const bugunNo = (new Date(`${bugun}T00:00:00Z`).getUTCDay() + 6) % 7;
        const fark = ((hedef - bugunNo + 7) % 7) || 7;
        tarih = gunEkle(bugun, fark);
        kalan = kalan.slice(0, gm.index) + " " + kalan.slice((gm.index ?? 0) + gm[0].length);
      }
    }
  }

  const baslik = kalan.replace(/\s+/g, " ").trim().replace(/^[-–:,]\s*/, "");
  if (!baslik) return null;
  const l = kucuk(baslik);
  // Duruşma kaydı dosyadan gelir; hızlı eklemeyle "duruşma" türü atanmaz (hazırlık gibi işler görev kalır).
  const tur: OgeTuru = /görüşme|toplantı|randevu/.test(l) ? "TOPLANTI" : "GOREV";
  return {
    baslik: baslik.charAt(0).toLocaleUpperCase("tr") + baslik.slice(1),
    tarih: tarih ?? bugun,
    saat,
    tur,
    takvim: "IS",
  };
}

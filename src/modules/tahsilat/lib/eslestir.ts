import { sade } from "./oku";
import type { Aday, MevcutKayit, Oneri } from "./tipler";

// Banka satırını dosyayla eşleştiren saf fonksiyon. "KESİN" yalnız birbirini doğrulayan iki ayrı
// bilgi varsa verilir; tek ipucu öneri olarak kalır ve karar kullanıcıya bırakılır.

// adlar: müvekkil ve karşı taraf adlarının ayırt edici kelimeleri (adKelimeleri ile bir kez hazırlanır)
export type EslesmeDosyasi = { id: string; dosyaNo: string | null; birimAdi: string | null; adlar: string[][] };
export type EslesmeVerisi = {
  dosyalar: EslesmeDosyasi[];
  // Daha önce işlenmiş ödemeler: gönderen (sade) -> dosya id listesi
  gecmis: Map<string, string[]>;
  bildirimler: { id: string; tutar: number; tarih: string; odeyenAdi: string | null; dosyaId: string | null }[];
  mevcutlar: (MevcutKayit & { tutar: number; tarih: string })[];
};
export type EslesecekSatir = { tarih: string; tutar: number; gonderen: string | null; aciklama: string | null };

const gunFarki = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86400000;
const EKLER = new Set("a s as anonim limited ltd sti sirketi sirket san sanayi tic ticaret ve ith ihr ithalat ihracat".split(" "));
export const adKelimeleri = (ad: string) => sade(ad).replace(/[/+-]/g, " ").split(/\s+/).filter((k) => k.length > 1 && !EKLER.has(k));

// Adın ayırt edici kelimelerinin tamamı (en az iki kelime) metinde geçiyor mu?
export function adGeciyorMu(ad: string, metin: string): boolean {
  return kelimelerVarMi(adKelimeleri(ad), new Set(adKelimeleri(metin)));
}
const kelimelerVarMi = (k: string[], m: Set<string>) => k.length >= 2 && k.every((x) => m.has(x));

// Çok dosyaya para gönderen kurumlar: "hep aynı dosyaya öderdi" bilgisi bunlarda güvenilmez.
const KURUM = /(icra|mudurlu|adalet|bakanli|mahkeme|sigorta|banka|vergi|hazine|sgk|sosyal guvenlik)/;

export function oneriBul(s: EslesecekSatir, v: EslesmeVerisi): Oneri {
  const metin = `${s.gonderen ?? ""} ${s.aciklama ?? ""}`;

  const adayBildirimler = v.bildirimler.filter((b) => b.tutar === s.tutar && gunFarki(b.tarih, s.tarih) <= 7);
  const adliBildirim = adayBildirimler.filter((b) => b.odeyenAdi && (adGeciyorMu(b.odeyenAdi, metin) || (s.gonderen && adGeciyorMu(s.gonderen, b.odeyenAdi))));
  if (adliBildirim.length === 1) {
    const b = adliBildirim[0];
    if (b.dosyaId) return { tur: "KESIN", bildirimId: b.id, adaylar: [{ dosyaId: b.dosyaId, neden: "Tahsilat Bildirimi ile gönderen ve tutar aynı" }] };
    const o = dosyaAdaylari(s, metin, v);
    return { ...o, tur: o.adaylar.length > 0 ? "ONERI" : "YOK", bildirimId: b.id };
  }

  const mevcut = v.mevcutlar.filter((m) => m.tutar === s.tutar && gunFarki(m.tarih, s.tarih) <= 3);
  if (mevcut.length > 0) {
    const m = mevcut.find((x) => s.gonderen && adGeciyorMu(s.gonderen, x.ozet)) ?? mevcut[0];
    return { tur: "MEVCUT", mevcut: { anahtar: m.anahtar, dosyaId: m.dosyaId, ozet: m.ozet }, adaylar: dosyaAdaylari(s, metin, v).adaylar };
  }
  const tutarli = adayBildirimler.filter((b) => b.dosyaId);
  if (tutarli.length > 0) {
    return { tur: "ONERI", adaylar: tutarli.slice(0, 4).map((b) => ({ dosyaId: b.dosyaId!, bildirimId: b.id, neden: "Aynı tutarda Tahsilat Bildirimi var" })) };
  }
  return dosyaAdaylari(s, metin, v);
}

function dosyaAdaylari(s: EslesecekSatir, metin: string, v: EslesmeVerisi): Oneri {
  const kelimeler = new Set(adKelimeleri(metin));
  const adVar = (d: EslesmeDosyasi) => d.adlar.some((a) => kelimelerVarMi(a, kelimeler));

  // Açıklamadaki esas numarası (tarih parçası olmayan 2023/2222)
  const nolar = new Set([...metin.matchAll(/(?<![\d./-])((?:19|20)\d{2})\s*\/\s*(\d{1,7})(?![\d./])/g)].map((m) => `${m[1]}/${Number(m[2])}`));
  if (nolar.size > 0) {
    const noluDosyalar = v.dosyalar.filter((d) => [...(d.dosyaNo ?? "").matchAll(/((?:19|20)\d{2})\s*\/\s*(\d+)/g)].some((m) => nolar.has(`${m[1]}/${Number(m[2])}`)));
    // Esas no tek başına yetmez: başka mahkemenin ya da dairenin numarası aynı olabilir.
    const birimSira = (t: string) => /(\d{1,3})\s*\.?\s*(?:genel )?(icra|asliye|is mah|agir|idare|sulh|aile|tuketici|ticaret)/.exec(sade(t).replace(/\s+/g, " "));
    const metinBirimi = birimSira(metin);
    const dogrulanan = noluDosyalar.filter((d) => {
      const b = birimSira(d.birimAdi ?? "");
      return adVar(d) || (!!metinBirimi && !!b && metinBirimi[1] === b[1] && metinBirimi[2] === b[2]);
    });
    if (noluDosyalar.length === 1 && dogrulanan.length === 1) return { tur: "KESIN", adaylar: [{ dosyaId: dogrulanan[0].id, neden: "Esas no ve taraf / daire açıklamada" }] };
    const sirali = [...dogrulanan, ...noluDosyalar.filter((d) => !dogrulanan.includes(d))];
    if (sirali.length > 0) return { tur: "ONERI", adaylar: sirali.slice(0, 4).map((d) => ({ dosyaId: d.id, neden: "Esas no açıklamada geçiyor" })) };
  }

  const adaylar: Aday[] = [];
  const g = sade(s.gonderen);
  const eski = g ? (v.gecmis.get(g) ?? []) : [];
  const eskiDosyalar = [...new Set(eski)];
  if (g && eskiDosyalar.length === 1 && eski.length >= 2 && !KURUM.test(g)) {
    return { tur: "KESIN", adaylar: [{ dosyaId: eskiDosyalar[0], neden: `Aynı gönderen bu dosyaya ${eski.length} kez ödedi` }] };
  }
  for (const id of eskiDosyalar.slice(0, 3)) adaylar.push({ dosyaId: id, neden: "Aynı gönderen daha önce bu dosyaya ödedi" });
  const adli = v.dosyalar.filter(adVar);
  for (const d of adli) {
    if (adaylar.length >= 4) break;
    if (!adaylar.some((a) => a.dosyaId === d.id)) adaylar.push({ dosyaId: d.id, neden: adli.length > 1 ? `Bu ad ${adli.length} dosyada geçiyor` : "Ad bu dosyada geçiyor" });
  }
  return { tur: adaylar.length > 0 ? "ONERI" : "YOK", adaylar };
}

export function turTahmini(s: { gonderen: string | null; aciklama: string | null }): string | null {
  const m = sade(`${s.gonderen ?? ""} ${s.aciklama ?? ""}`);
  if (/(maas|ucret) (haciz|haczi|kesinti)/.test(m)) return "İcra tahsilatı (maaş)";
  if (/reddiyat/.test(m)) return "İcra tahsilatı (icradan)";
  if (/deger kaybi/.test(m)) return "Değer kaybı";
  if (/gider avansi/.test(m) && /iade/.test(m)) return "İade (gider avansı)";
  if (/danismanlik/.test(m)) return "Avukatlık ücreti (düzenli danışmanlık)";
  return null;
}

import { cache } from "react";
import { prisma } from "@/core/db/prisma";
import { adKelimeleri } from "./eslestir";
import { sade } from "./oku";
import { CEKIRDEK, mecraBul, type Deger, type Mecra } from "./tablo-sutunlari";

export type { Mecra };

// Büroya gelen bütün paraların tek listesi. Tahsilat Tablosu, Nakit Kasa ve Müvekkil Nakit Akışı buradan okur;
// hiçbiri ayrı kayıt tutmaz. Kaynaklar: Google Sheets kopyası + Kokpit'e girilen gelen paralar.

export type Kimden = "MUVEKKIL" | "DOSYA" | "BELIRSIZ";
export type Kayit = {
  id: string;
  kaynak: "SHEET" | "KOKPIT";
  liste: "GENEL" | "SIGORTA";
  donem: string | null;
  tarih: string | null; // YYYY-AA-GG
  tutar: number | null;
  muvekkil: string | null;
  karsiTaraf: string | null;
  odeyen: string | null;
  dosyaNo: string | null;
  kanal: string | null;
  mecra: Mecra;
  odemeTuru: string | null;
  kimden: Kimden;
  objekt: string | null;
  cari: string | null;
  sayfa: string | null;
  satirNo: number;
  // Tabloda Kokpit'te yazılan hücreler (sütun -> değer) ve düzeltilen hücrelerin kaynaktaki özgün hali.
  duz: Record<string, Deger> | null;
  asil: Record<string, Deger | null> | null;
  // Bu satırla aynı para olduğu için gizlenen Kokpit kaydı; ona yazılan hücreler burada görünür.
  bagli: string | null;
  // Tabloda elle eklenen satırın aynısı Sheet'te ya da banka listesinde de var gibi görünüyor.
  cift: boolean;
  // Aynı para hem Sheet'te hem Kokpit'te var; bir kez sayılır.
  kokpitteDe: boolean;
  // Elle eklenmiş ve hesaba işlenmemiş satır: buradan düzeltilebilir.
  elle: { hesapId: string; aciklama: string | null } | null;
  sira: number;
};

// Parayı müvekkilin kendisi mi ödedi, dosyadan (karşı taraf, icra, sigorta, iade) mı geldi?
export function kimdenBul(k: { odemeTuru: string | null; muvekkil: string | null; odeyen: string | null; karsiTaraf: string | null }): Kimden {
  const t = sade(k.odemeTuru);
  if (/muv gelen|muvekkil(den| c)|^av(ukatlik)? ucr|danismanlik/.test(t)) return "MUVEKKIL";
  if (/^icra|maas haczi|deger kaybi|hasar|kazanc kaybi|^iade|avans iadesi|teminat|sigorta|ilamli|banka sorumluluk|kcek/.test(t)) return "DOSYA";
  const [m, o, b] = [k.muvekkil, k.odeyen, k.karsiTaraf].map((x) => adKelimeleri(x ?? ""));
  const ayni = (x: string[], y: string[]) => x.length > 0 && y.length > 0 && (x.every((w) => y.includes(w)) || y.every((w) => x.includes(w)));
  if (ayni(m, o)) return "MUVEKKIL";
  return ayni(b, o) ? "DOSYA" : "BELIRSIZ";
}

export type Alanlar = Record<string, Deger>;
const metinMi = (v: Deger | undefined) => (v === undefined || v === "" ? null : String(v));

// Düzeltilmiş hücreleri kaydın üzerine uygular. Kokpit kayıtlarında dolu bilgi kaynağından düzeltilir, burada ezilmez.
function duzelt(k: Kayit, alanlar: Alanlar): Kayit {
  const y = { ...k, duz: { ...alanlar, ...(k.duz ?? {}) }, asil: { ...(k.asil ?? {}) } };
  for (const a of CEKIRDEK) {
    if (!(a in alanlar) || (k.duz && a in k.duz)) continue;
    const eski = k[a as keyof Kayit] as Deger | null;
    if (k.kaynak === "KOKPIT" && (eski !== null || a === "tutar" || a === "tarih" || a === "cari")) {
      delete y.duz[a];
      continue;
    }
    y.asil[a] = eski;
    if (a === "tutar") y.tutar = typeof alanlar[a] === "number" ? alanlar[a] : null;
    else if (a === "objekt" || a === "cari") y[a] = metinMi(alanlar[a]) ?? "BOS";
    else y[a as "muvekkil" | "karsiTaraf" | "odeyen" | "dosyaNo" | "tarih" | "kanal" | "odemeTuru"] = metinMi(alanlar[a]);
  }
  y.mecra = "kanal" in alanlar && k.kaynak === "SHEET" ? mecraBul(y.kanal) : y.mecra;
  y.kimden = y.liste === "SIGORTA" ? "DOSYA" : kimdenBul(y);
  return y;
}

const gunMetni = (d: Date) => d.toISOString().slice(0, 10);
const GUN_MS = 86400000;

export const tahsilatKayitlari = cache(async (): Promise<Kayit[]> => {
  const [sheet, banka, gelen, havuz, cari, dagitim, hesaplar, duzeltmeler] = await Promise.all([
    prisma.tahsilatTabloSatiri.findMany({ omit: { alanlar: true }, include: { kaynak: { select: { tur: true } } } }),
    prisma.bankaSatiri.findMany({ where: { durum: { not: "TAHSILAT_DEGIL" } } }),
    prisma.gelenOdemeKaydi.findMany({ where: { durum: "TEYIT_EDILDI" } }),
    prisma.paraHavuzuGirisi.findMany(),
    // Dosyaya doğrudan "Ödeme ekle" ile girilen para: ödeme yöntemi seçilmiş alacak kaydı.
    prisma.cariHareketi.findMany({
      where: { yon: "ALACAK", hesap: { paraHesabiMi: true, grup: "MUVEKKIL" }, odemeYontemiId: { not: null } },
      select: { id: true, tarih: true, tutar: true, aciklama: true, dosyaId: true, olusturmaTarihi: true, odemeYontemi: { select: { etiket: true } }, musteri: { select: { adSoyadUnvan: true } } },
    }),
    prisma.paraHavuzuDagitimi.findMany({ select: { cariHareketId: true, girisId: true, musteriId: true } }),
    prisma.paraHesabi.findMany({ select: { id: true, ad: true, tur: true } }),
    prisma.tahsilatSatirDuzeltmesi.findMany({ omit: { gecmis: true }, orderBy: { olusturmaTarihi: "asc" } }),
  ]);
  const duzeltme = new Map(duzeltmeler.map((d) => [d.kayitId, d]));
  const DUZSUZ = { duz: null, asil: null, bagli: null, cift: false };

  const hesap = new Map(hesaplar.map((h) => [h.id, h]));
  const gelenHarita = new Map(gelen.map((g) => [g.id, g]));
  const dosyaIdleri = [...new Set([...banka, ...gelen, ...cari].map((x) => x.dosyaId).filter((x): x is string => !!x))];
  const musteriIdleri = [...new Set([...gelen.map((g) => g.musteriId), ...dagitim.map((d) => d.musteriId)].filter((x): x is string => !!x))];
  const havuzYontemleri = [...new Set(havuz.map((h) => h.odemeYontemiId).filter((x): x is string => !!x))];
  const [dosyalar, musteriler, havuzYontem] = await Promise.all([
    prisma.davaDosyasi.findMany({ where: { id: { in: dosyaIdleri } }, select: { id: true, dosyaNo: true, birimAdi: true, muvekkiller: { select: { musteri: { select: { adSoyadUnvan: true } } } } } }),
    prisma.musteri.findMany({ where: { id: { in: musteriIdleri } }, select: { id: true, adSoyadUnvan: true } }),
    prisma.secenekDegeri.findMany({ where: { id: { in: havuzYontemleri } }, select: { id: true, etiket: true } }),
  ]);
  const dosya = new Map(dosyalar.map((d) => [d.id, d]));
  const musteri = new Map(musteriler.map((m) => [m.id, m.adSoyadUnvan]));
  const yontem = new Map(havuzYontem.map((y) => [y.id, y.etiket]));

  const kokpit: Kayit[] = [];
  const ekle = (x: {
    id: string;
    tarih: Date;
    tutar: number;
    dosyaId: string | null;
    muvekkil: string | null;
    odeyen: string | null;
    aciklama: string | null;
    kanal: string | null;
    mecra: Mecra;
    tur: string | null;
    objekt: string | null;
    islendi: boolean;
    elle: Kayit["elle"];
    sira: number;
  }) => {
    const d = x.dosyaId ? dosya.get(x.dosyaId) : undefined;
    const muvekkil = x.muvekkil ?? (d ? d.muvekkiller.map((m) => m.musteri.adSoyadUnvan).join(", ") || null : null);
    const tarih = gunMetni(x.tarih);
    const temel = { odemeTuru: x.tur, muvekkil, odeyen: x.odeyen ?? x.aciklama, karsiTaraf: null };
    const kayit: Kayit = {
      ...DUZSUZ,
      ...temel,
      id: x.id,
      kaynak: "KOKPIT",
      liste: "GENEL",
      donem: tarih.slice(0, 7),
      tarih,
      tutar: x.tutar,
      dosyaNo: d ? [d.birimAdi, d.dosyaNo].filter(Boolean).join(" ") || null : null,
      kanal: x.kanal,
      mecra: x.mecra,
      kimden: kimdenBul(temel),
      objekt: x.objekt,
      cari: x.islendi ? "ISLENDI" : "ISLENMEDI",
      sayfa: null,
      satirNo: 0,
      kokpitteDe: false,
      elle: x.elle,
      sira: x.sira,
    };
    const dz = duzeltme.get(x.id)?.alanlar as Alanlar | undefined;
    kokpit.push(dz ? duzelt(kayit, dz) : kayit);
  };
  const hesapMecrasi = (id: string | null): Mecra => (!id ? "BELIRSIZ" : hesap.get(id)?.tur === "NAKIT" ? "NAKIT" : "BANKA");
  const OBJEKT: Record<string, string> = { BEKLIYOR: "ISLENMEDI", ISLENDI: "ISLENDI", GEREKMEZ: "GEREKMEZ" };

  // Aynı para birden çok tabloda iz bırakır; her biri yalnız ilk görüldüğü yerde sayılır.
  const sayilanGelen = new Set<string>();
  const sayilanHavuz = new Set<string>();
  const sayilanCari = new Set<string>();
  const gelenSay = (g: { id: string; havuzGirisiId: string | null; cariHareketId: string | null }) => {
    sayilanGelen.add(g.id);
    if (g.havuzGirisiId) sayilanHavuz.add(g.havuzGirisiId);
    if (g.cariHareketId) sayilanCari.add(g.cariHareketId);
  };
  for (const b of banka) {
    const g = b.gelenOdemeId ? gelenHarita.get(b.gelenOdemeId) : undefined;
    if (g) gelenSay(g);
    if (b.mevcutKayit?.startsWith("cari:")) sayilanCari.add(b.mevcutKayit.slice(5));
    if (b.mevcutKayit?.startsWith("havuz:")) sayilanHavuz.add(b.mevcutKayit.slice(6));
    ekle({
      id: `b:${b.id}`,
      tarih: b.tarih,
      tutar: Number(b.tutar),
      dosyaId: b.dosyaId,
      muvekkil: g?.musteriId ? (musteri.get(g.musteriId) ?? null) : null,
      odeyen: b.gonderen,
      aciklama: b.aciklama,
      kanal: hesap.get(b.hesapId)?.ad ?? null,
      mecra: hesapMecrasi(b.hesapId),
      tur: b.tur,
      objekt: OBJEKT[b.objekt] ?? null,
      islendi: b.durum === "ISLENDI",
      elle: !b.yuklemeId && b.durum === "TASLAK" && !b.gelenOdemeId ? { hesapId: b.hesapId, aciklama: b.aciklama } : null,
      sira: b.olusturmaTarihi.getTime(),
    });
  }
  // Mevcut kayda bağlanan banka satırı o kaydın ödeme bildirimini de kapsar.
  for (const g of gelen) if ((g.cariHareketId && sayilanCari.has(g.cariHareketId)) || (g.havuzGirisiId && sayilanHavuz.has(g.havuzGirisiId))) gelenSay(g);
  for (const g of gelen) {
    if (sayilanGelen.has(g.id)) continue;
    gelenSay(g);
    ekle({
      id: `g:${g.id}`,
      tarih: g.tarih,
      tutar: Number(g.tutar),
      dosyaId: g.dosyaId,
      muvekkil: g.musteriId ? (musteri.get(g.musteriId) ?? null) : null,
      odeyen: g.odeyenAdi,
      aciklama: g.aciklama,
      kanal: g.hesapId ? (hesap.get(g.hesapId)?.ad ?? null) : null,
      mecra: hesapMecrasi(g.hesapId),
      tur: null,
      objekt: null,
      islendi: true,
      elle: null,
      sira: g.olusturmaTarihi.getTime(),
    });
  }
  const dagitimMusterisi = new Map<string, string[]>();
  for (const d of dagitim) {
    if (d.cariHareketId) sayilanCari.add(d.cariHareketId);
    dagitimMusterisi.set(d.girisId, [...(dagitimMusterisi.get(d.girisId) ?? []), d.musteriId]);
  }
  for (const h of havuz) {
    if (sayilanHavuz.has(h.id)) continue;
    const y = h.odemeYontemiId ? (yontem.get(h.odemeYontemiId) ?? null) : null;
    const sahipler = [...new Set(dagitimMusterisi.get(h.id) ?? [])];
    ekle({
      id: `h:${h.id}`,
      tarih: h.tarih,
      tutar: Number(h.tutar),
      dosyaId: null,
      muvekkil: sahipler.length === 1 ? (musteri.get(sahipler[0]) ?? null) : null,
      odeyen: h.kaynak,
      aciklama: h.aciklama ?? "Para Havuzu",
      kanal: (h.hesapId ? hesap.get(h.hesapId)?.ad : null) ?? y,
      mecra: h.hesapId ? hesapMecrasi(h.hesapId) : mecraBul(y),
      tur: null,
      objekt: null,
      islendi: true,
      elle: null,
      sira: h.olusturmaTarihi.getTime(),
    });
  }
  for (const c of cari) {
    if (sayilanCari.has(c.id)) continue;
    ekle({
      id: `c:${c.id}`,
      tarih: c.tarih,
      tutar: Number(c.tutar),
      dosyaId: c.dosyaId,
      muvekkil: c.musteri.adSoyadUnvan,
      odeyen: null,
      aciklama: c.aciklama,
      kanal: c.odemeYontemi?.etiket ?? null,
      mecra: mecraBul(c.odemeYontemi?.etiket ?? null),
      tur: null,
      objekt: null,
      islendi: true,
      elle: null,
      sira: c.olusturmaTarihi.getTime(),
    });
  }

  const liste: Kayit[] = sheet.flatMap((s) => {
    const dz = duzeltme.get(`s:${s.id}`);
    if (dz?.kaldirilma) return [];
    const temel = { odemeTuru: s.tur, muvekkil: s.muvekkil, odeyen: s.odeyen, karsiTaraf: s.karsiTaraf };
    const kayit: Kayit = {
      ...DUZSUZ,
      ...temel,
      id: `s:${s.id}`,
      kaynak: "SHEET",
      liste: s.kaynak.tur === "SIGORTA" ? "SIGORTA" : "GENEL",
      donem: s.donem,
      tarih: s.tarih ? gunMetni(s.tarih) : null,
      tutar: s.tutar === null ? null : Number(s.tutar),
      dosyaNo: s.dosyaNo,
      kanal: s.kanal,
      mecra: mecraBul(s.kanal),
      kimden: s.kaynak.tur === "SIGORTA" ? "DOSYA" : kimdenBul(temel),
      objekt: s.objekt,
      cari: s.cari,
      sayfa: s.sayfa,
      satirNo: s.satirNo,
      kokpitteDe: false,
      elle: null,
      sira: s.satirNo,
    };
    return [dz ? duzelt(kayit, dz.alanlar as Alanlar) : kayit];
  });

  // Geçiş döneminde aynı para hem Sheet'e hem Kokpit'e yazılabilir: tutar aynı, tarih en çok 3 gün farklı ve
  // adların en az bir ayırt edici kelimesi ortaksa tek kayıt sayılır. Emin olunamayan kayıt gizlenmez.
  const tutaraGore = new Map<number, number[]>();
  liste.forEach((s, i) => s.tutar !== null && tutaraGore.set(s.tutar, [...(tutaraGore.get(s.tutar) ?? []), i]));
  const kelimeler = (k: Kayit) => new Set(adKelimeleri([k.muvekkil, k.karsiTaraf, k.odeyen].filter(Boolean).join(" ")).filter((w) => w.length > 2 && !/^\d+$/.test(w)));
  const ayniPara = (k: Kayit) => {
    const kk = kelimeler(k);
    return (s: Kayit) => (s.tarih && k.tarih ? Math.abs(Date.parse(s.tarih) - Date.parse(k.tarih)) <= 3 * GUN_MS : s.donem === k.donem) && [...kelimeler(s)].some((w) => kk.has(w));
  };
  for (const k of kokpit) {
    const ayni = ayniPara(k);
    const sira = (tutaraGore.get(k.tutar!) ?? []).find((i) => !liste[i].kokpitteDe && ayni(liste[i]));
    if (sira !== undefined) {
      let es = liste[sira];
      if (k.duz) es = liste[sira] = duzelt(es, k.duz);
      es.kokpitteDe = true;
      es.bagli = k.id;
      // Sheet'te kanal yazılmamışsa Kokpit'teki hesap bilgisi kullanılır.
      if (es.mecra === "BELIRSIZ") es.mecra = k.mecra;
    } else liste.push(k);
  }

  // Tabloda Kokpit'te eklenen satırlar: Sheet satırı gibi davranır, hesaplara işlemez. Başka yerde de varsa
  // kendiliğinden gizlenmez (iki eşit taksit olabilir); ekranda uyarı verilir.
  for (const d of duzeltmeler) {
    const a = d.alanlar as Alanlar;
    if (!d.kayitId.startsWith("y:") || d.kaldirilma || Object.keys(a).length === 0) continue;
    const bos: Kayit = {
      ...DUZSUZ, id: d.kayitId, kaynak: "SHEET", liste: d.liste === "SIGORTA" ? "SIGORTA" : "GENEL", donem: d.donem, tarih: null, tutar: null, muvekkil: null, karsiTaraf: null, odeyen: null,
      dosyaNo: null, kanal: null, mecra: "BELIRSIZ", odemeTuru: null, kimden: "BELIRSIZ", objekt: "BOS", cari: "BOS", sayfa: null, satirNo: 9999, kokpitteDe: false, elle: null, sira: d.olusturmaTarihi.getTime(),
    };
    const k = { ...duzelt(bos, a), asil: null };
    if (k.tutar !== null) k.cift = liste.some((s) => s.tutar === k.tutar && s.id !== k.id && ayniPara(k)(s));
    liste.push(k);
  }
  return liste.sort((a, b) => (b.tarih ?? `${b.donem ?? "0000-00"}-00`).localeCompare(a.tarih ?? `${a.donem ?? "0000-00"}-00`) || b.sira - a.sira);
});

export const adiVarMi = (k: Kayit) => !!(k.muvekkil || k.karsiTaraf || k.odeyen);

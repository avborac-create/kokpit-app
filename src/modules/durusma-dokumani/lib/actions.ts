"use server";

import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { modulErisimiVarMi } from "@/core/auth/modul-izni";

export type BolumVeri = {
  id: string;
  ad: string;
  sabitTur: "BEYANLAR" | "GIZLI_SILAHLAR" | null;
  tur: string;
  html: string;
  veri: unknown;
  sira: number;
  ozel: boolean; // yalniz sahibi gorur (bu kullanici)
  guncelleme: string; // ISO
};
export type DokumanOzeti = { id: string; baslik: string; durusmaTarihi: string | null };
export type SurumVeri = { id: string; ad: string; kim: string; tarih: string };

async function yetki() {
  const k = await mevcutKullanici();
  if (!k || !(await modulErisimiVarMi("avukat"))) throw new Error("Bu işlem için yetkiniz yok.");
  return k;
}

// Yalniz bu etiketler kalir; ozellikler (onclick, style, href...) atilir. Cipler icin class="chip" ve data-evrak-id korunur.
const IZINLI = new Set(["b", "strong", "i", "em", "u", "p", "br", "ul", "ol", "li", "div", "span", "mark", "h3", "h4"]);
function htmlTemizle(girdi: string): string {
  const govde = girdi
    .replace(/<(script|style|iframe|object|embed)[\s\S]*?<\/\1>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "");
  return govde.replace(/<(\/?)([a-zA-Z0-9]+)([^>]*)>/g, (_t, kapanis: string, ad: string, oz: string) => {
    const etiket = ad.toLowerCase();
    if (!IZINLI.has(etiket)) return "";
    if (kapanis) return `</${etiket}>`;
    let ek = "";
    if (etiket === "span") {
      if (/class\s*=\s*["']chip["']/i.test(oz)) ek += ' class="chip"';
      const ev = /data-evrak-id\s*=\s*["']([A-Za-z0-9_-]{1,40})["']/i.exec(oz);
      if (ev) ek += ` data-evrak-id="${ev[1]}"`;
    }
    return `<${etiket}${ek}>`;
  });
}

const gorunur = (kullaniciId: string) => ({ silinmeTarihi: null, OR: [{ ozelKullaniciId: null }, { ozelKullaniciId: kullaniciId }] });

function bolumVerisi(b: { id: string; ad: string; sabitTur: string | null; tur: string; html: string; veri: unknown; sira: number; ozelKullaniciId: string | null; updatedAt: Date }): BolumVeri {
  return { id: b.id, ad: b.ad, sabitTur: b.sabitTur as BolumVeri["sabitTur"], tur: b.tur, html: b.html, veri: b.veri, sira: b.sira, ozel: b.ozelKullaniciId !== null, guncelleme: b.updatedAt.toISOString() };
}

export async function dokumanlariListele(dosyaId: string): Promise<DokumanOzeti[]> {
  await yetki();
  const l = await prisma.durusmaDokumani.findMany({ where: { davaDosyasiId: dosyaId }, orderBy: { createdAt: "desc" }, select: { id: true, baslik: true, durusmaTarihi: true } });
  return l.map((d) => ({ id: d.id, baslik: d.baslik, durusmaTarihi: d.durusmaTarihi ? d.durusmaTarihi.toISOString() : null }));
}

export async function dokumanGetir(dokumanId: string): Promise<{ bolumler: BolumVeri[]; silinenler: { id: string; ad: string }[] }> {
  const k = await yetki();
  const [b, s] = await Promise.all([
    prisma.durusmaDokumaniBolumu.findMany({ where: { dokumanId, ...gorunur(k.kullaniciId) }, orderBy: [{ sira: "asc" }, { createdAt: "asc" }] }),
    prisma.durusmaDokumaniBolumu.findMany({
      where: { dokumanId, silinmeTarihi: { not: null }, OR: [{ ozelKullaniciId: null }, { ozelKullaniciId: k.kullaniciId }] },
      select: { id: true, ad: true },
      orderBy: { silinmeTarihi: "desc" },
    }),
  ]);
  return { bolumler: b.map(bolumVerisi), silinenler: s };
}

// Yeni doküman: Beyanlar (dosyayi gorenlere acik) + Gizli silahlar (yalniz olusturana). kopyaDokumanId doluysa bolumleri oradan kopyalanir.
export async function dokumanOlustur(dosyaId: string, baslik: string, durusmaTarihi: string | null, kopyaDokumanId?: string): Promise<string> {
  const k = await yetki();
  const ad = baslik.trim().slice(0, 120) || "Duruşma dokümanı";
  const tarih = durusmaTarihi && /^\d{4}-\d{2}-\d{2}/.test(durusmaTarihi) ? new Date(durusmaTarihi) : null;
  const kaynak = kopyaDokumanId
    ? await prisma.durusmaDokumaniBolumu.findMany({ where: { dokumanId: kopyaDokumanId, ...gorunur(k.kullaniciId) }, orderBy: { sira: "asc" } })
    : [];
  const d = await prisma.durusmaDokumani.create({ data: { davaDosyasiId: dosyaId, baslik: ad, durusmaTarihi: tarih, olusturanId: k.kullaniciId } });
  const sablon = kaynak.length
    ? kaynak.map((b) => ({ ad: b.ad, sabitTur: b.sabitTur, tur: b.tur, html: b.html, veri: (b.veri ?? undefined) as never, ozelKullaniciId: b.ozelKullaniciId }))
    : [
        { ad: "Beyanlar", sabitTur: "BEYANLAR", tur: "SERBEST", html: "", veri: undefined, ozelKullaniciId: null },
        { ad: "Gizli silahlar", sabitTur: "GIZLI_SILAHLAR", tur: "SERBEST", html: "", veri: undefined, ozelKullaniciId: k.kullaniciId },
      ];
  await prisma.durusmaDokumaniBolumu.createMany({
    data: sablon.map((b, i) => ({ dokumanId: d.id, ad: b.ad, sabitTur: b.sabitTur, tur: b.tur, html: b.html, veri: b.veri, sira: i, ozelKullaniciId: b.ozelKullaniciId, guncelleyenId: k.kullaniciId })),
  });
  return d.id;
}

async function bolumuBul(id: string, kullaniciId: string) {
  const b = await prisma.durusmaDokumaniBolumu.findFirst({ where: { id, OR: [{ ozelKullaniciId: null }, { ozelKullaniciId: kullaniciId }] } });
  if (!b) throw new Error("Başlık bulunamadı.");
  return b;
}

// Kaydet: eski hal, son surumden 3 dakikadan eskiyse surum olarak saklanir (kim, ne zaman izlenir).
export async function bolumKaydet(id: string, girdi: { html?: string; ad?: string; veri?: unknown }): Promise<{ guncelleme: string }> {
  const k = await yetki();
  const b = await bolumuBul(id, k.kullaniciId);
  const yeniHtml = girdi.html !== undefined ? htmlTemizle(girdi.html).slice(0, 400_000) : undefined;
  const yeniAd = girdi.ad !== undefined && !b.sabitTur ? girdi.ad.trim().slice(0, 80) || b.ad : undefined;
  const degisti = (yeniHtml !== undefined && yeniHtml !== b.html) || (yeniAd !== undefined && yeniAd !== b.ad) || girdi.veri !== undefined;
  if (!degisti) return { guncelleme: b.updatedAt.toISOString() };
  const son = await prisma.durusmaDokumaniSurumu.findFirst({ where: { bolumId: id }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
  if (!son || Date.now() - son.createdAt.getTime() > 3 * 60_000) {
    await prisma.durusmaDokumaniSurumu.create({ data: { bolumId: id, ad: b.ad, html: b.html, veri: (b.veri ?? undefined) as never, kimId: b.guncelleyenId ?? k.kullaniciId } });
  }
  const g = await prisma.durusmaDokumaniBolumu.update({
    where: { id },
    data: { ...(yeniHtml !== undefined ? { html: yeniHtml } : {}), ...(yeniAd !== undefined ? { ad: yeniAd } : {}), ...(girdi.veri !== undefined ? { veri: girdi.veri as never } : {}), guncelleyenId: k.kullaniciId },
    select: { updatedAt: true },
  });
  return { guncelleme: g.updatedAt.toISOString() };
}

export async function bolumEkle(dokumanId: string, ad: string, tur: "SERBEST" | "TANIK" = "SERBEST", html = ""): Promise<BolumVeri> {
  const k = await yetki();
  const son = await prisma.durusmaDokumaniBolumu.aggregate({ where: { dokumanId }, _max: { sira: true } });
  const b = await prisma.durusmaDokumaniBolumu.create({
    data: { dokumanId, ad: ad.trim().slice(0, 80) || "Yeni başlık", tur, html: htmlTemizle(html), sira: (son._max.sira ?? -1) + 1, guncelleyenId: k.kullaniciId },
  });
  return bolumVerisi(b);
}

export async function bolumleriSirala(dokumanId: string, idler: string[]): Promise<void> {
  const k = await yetki();
  const gor = await prisma.durusmaDokumaniBolumu.findMany({ where: { dokumanId, ...gorunur(k.kullaniciId) }, select: { id: true } });
  const izinli = new Set(gor.map((x) => x.id));
  const liste = idler.filter((i) => izinli.has(i));
  await prisma.$transaction(liste.map((id, sira) => prisma.durusmaDokumaniBolumu.update({ where: { id }, data: { sira }, select: { id: true } })));
}

// Silme geri alinabilir (kalici silme yok); sabit basliklar silinemez.
export async function bolumSil(id: string): Promise<void> {
  const k = await yetki();
  const b = await bolumuBul(id, k.kullaniciId);
  if (b.sabitTur) throw new Error("Sabit başlık silinemez.");
  await prisma.durusmaDokumaniBolumu.update({ where: { id }, data: { silinmeTarihi: new Date(), guncelleyenId: k.kullaniciId } });
}

export async function bolumGeriAl(id: string): Promise<BolumVeri> {
  const k = await yetki();
  const b = await prisma.durusmaDokumaniBolumu.findFirst({ where: { id, OR: [{ ozelKullaniciId: null }, { ozelKullaniciId: k.kullaniciId }] } });
  if (!b) throw new Error("Başlık bulunamadı.");
  const son = await prisma.durusmaDokumaniBolumu.aggregate({ where: { dokumanId: b.dokumanId }, _max: { sira: true } });
  const g = await prisma.durusmaDokumaniBolumu.update({ where: { id }, data: { silinmeTarihi: null, sira: (son._max.sira ?? 0) + 1, guncelleyenId: k.kullaniciId } });
  return bolumVerisi(g);
}

// Basligi "yalniz ben" yap / herkese ac. Gizli silahlar hep ozeldir; baskasinin ozel basligi acilamaz.
export async function bolumOzelYap(id: string, ozel: boolean): Promise<void> {
  const k = await yetki();
  const b = await bolumuBul(id, k.kullaniciId);
  if (b.sabitTur === "GIZLI_SILAHLAR" && !ozel) throw new Error("Gizli silahlar her zaman yalnız size görünür.");
  if (!ozel && b.ozelKullaniciId !== k.kullaniciId) return;
  await prisma.durusmaDokumaniBolumu.update({ where: { id }, data: { ozelKullaniciId: ozel ? k.kullaniciId : null, guncelleyenId: k.kullaniciId } });
}

export async function surumleriListele(bolumId: string): Promise<SurumVeri[]> {
  const k = await yetki();
  await bolumuBul(bolumId, k.kullaniciId);
  const l = await prisma.durusmaDokumaniSurumu.findMany({ where: { bolumId }, orderBy: { createdAt: "desc" }, take: 30 });
  const kisiler = await prisma.kullanici.findMany({ where: { id: { in: [...new Set(l.map((x) => x.kimId).filter((x): x is string => !!x))] } }, select: { id: true, adSoyad: true } });
  const ad = new Map(kisiler.map((x) => [x.id, x.adSoyad]));
  return l.map((x) => ({ id: x.id, ad: x.ad, kim: (x.kimId && ad.get(x.kimId)) || "—", tarih: x.createdAt.toISOString() }));
}

export async function surumOnizle(surumId: string): Promise<{ html: string }> {
  const k = await yetki();
  const s = await prisma.durusmaDokumaniSurumu.findUnique({ where: { id: surumId } });
  if (!s) throw new Error("Sürüm bulunamadı.");
  await bolumuBul(s.bolumId, k.kullaniciId);
  return { html: s.html };
}

// Eski surume don: mevcut hal once surum olarak saklanir (donus da geri alinabilir).
export async function surumeDon(surumId: string): Promise<BolumVeri> {
  const k = await yetki();
  const s = await prisma.durusmaDokumaniSurumu.findUnique({ where: { id: surumId } });
  if (!s) throw new Error("Sürüm bulunamadı.");
  const b = await bolumuBul(s.bolumId, k.kullaniciId);
  await prisma.durusmaDokumaniSurumu.create({ data: { bolumId: b.id, ad: b.ad, html: b.html, veri: (b.veri ?? undefined) as never, kimId: k.kullaniciId } });
  const g = await prisma.durusmaDokumaniBolumu.update({ where: { id: b.id }, data: { html: s.html, veri: (s.veri ?? undefined) as never, guncelleyenId: k.kullaniciId } });
  return bolumVerisi(g);
}

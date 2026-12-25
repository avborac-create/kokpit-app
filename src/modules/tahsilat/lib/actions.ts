"use server";

import ExcelJS from "exceljs";
import type { BankaSatiri, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { pushGonder } from "@/core/bildirim/push";
import { baslikImzasi, baslikSatiriBul, eslemeBul, eslemeYeterli, izleriUret, metinTablosunuOku, satirlariOku, tarihOku, tutarOku, type Hucre } from "./oku";
import { turTahmini } from "./eslestir";
import { exceldenTablo } from "./excel";
import { odemeyiHesabaYaz, odemeyiHesaptanGeriCek } from "./hesaba-yaz";
import { ALANLAR, TAHSILAT_TURLERI, type Esleme, type OkunanSatir } from "./tipler";
import { onerileriHesapla } from "./veri";

const EN_BUYUK = 4 * 1024 * 1024;
const EN_COK_SATIR = 5000;

async function yetkili() {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Oturum bulunamadı.");
  if (!(await ekonomiDuzenleyebilirMi())) throw new Error("Bu işlem yalnız finans yetkilisi ve yöneticiye açık.");
  return k;
}
const hataMetni = (e: unknown, yedek: string) => (e instanceof Error ? e.message : yedek);
const simdi = () => new Date().toISOString();
function izEkle(s: { gecmis: Prisma.JsonValue }, kim: string, ne: string): Prisma.InputJsonValue {
  return [...(Array.isArray(s.gecmis) ? s.gecmis : []), { t: simdi(), kim, ne }] as Prisma.InputJsonValue;
}
function yenile(dosyaId?: string | null) {
  revalidatePath("/kokpit/finans", "layout");
  revalidatePath("/kokpit/hizli-veri-girisi/para-trafigi");
  if (dosyaId) revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

// ---------- Yükleme ----------

async function tabloyuOku(dosya: File): Promise<Hucre[][]> {
  const tampon = Buffer.from(await dosya.arrayBuffer());
  if (tampon.subarray(0, 4).toString("hex") === "d0cf11e0") throw new Error("Bu dosya eski Excel biçiminde (.xls). Excel'de açıp “Farklı kaydet” ile .xlsx olarak kaydedin, sonra yükleyin.");
  if (tampon.subarray(0, 4).toString() === "%PDF") throw new Error("PDF okunmuyor. Bankadan aynı listeyi Excel olarak indirin.");
  if (tampon.subarray(0, 2).toString() !== "PK") {
    // Türkçe karakterli eski dışa aktarımlar windows-1254 olabilir.
    let metin: string;
    try {
      metin = new TextDecoder("utf-8", { fatal: true }).decode(tampon);
    } catch {
      metin = new TextDecoder("windows-1254").decode(tampon);
    }
    return metinTablosunuOku(metin.replace(/^\ufeff/, ""));
  }
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(tampon as unknown as ArrayBuffer);
  } catch {
    throw new Error("Excel dosyası açılamadı. Dosya bozuk olabilir.");
  }
  // En çok satırı olan sayfa hareket listesidir.
  const ws = [...wb.worksheets].sort((a, b) => b.actualRowCount - a.actualRowCount)[0];
  if (!ws) throw new Error("Excel dosyasında sayfa yok.");
  return exceldenTablo(ws);
}

function eslemeCoz(ham: unknown, sutunSayisi: number): Esleme | null {
  if (typeof ham !== "string" || !ham) return null;
  const o = JSON.parse(ham) as Record<string, unknown>;
  const e: Esleme = {};
  for (const a of ALANLAR) {
    const n = o[a];
    if (typeof n === "number" && Number.isInteger(n) && n >= 0 && n < sutunSayisi) e[a] = n;
  }
  return e;
}

async function hazirla(fd: FormData) {
  const dosya = fd.get("dosya");
  if (!(dosya instanceof File) || dosya.size === 0) throw new Error("Bankadan indirdiğiniz dosyayı seçin.");
  if (dosya.size > EN_BUYUK) throw new Error("Dosya çok büyük (en çok 4 MB). Daha kısa bir tarih aralığı indirin.");
  const hesap = await prisma.paraHesabi.findUnique({ where: { id: String(fd.get("hesapId") ?? "") } });
  if (!hesap) throw new Error("Paranın geldiği banka hesabını seçin.");
  const tablo = await tabloyuOku(dosya);
  if (tablo.length > EN_COK_SATIR) throw new Error(`Tek seferde en çok ${EN_COK_SATIR} satır okunur.`);
  const b = baslikSatiriBul(tablo);
  if (b < 0) throw new Error("Dosyada tablo bulunamadı.");
  const basliklar = tablo[b];
  const sutunSayisi = Math.max(...tablo.slice(b, b + 20).map((s) => s.length));
  const imza = baslikImzasi(basliklar);
  let esleme = eslemeCoz(fd.get("esleme"), sutunSayisi);
  if (!esleme) {
    const onceki = await prisma.bankaYuklemesi.findFirst({ where: { imza }, orderBy: { olusturmaTarihi: "desc" }, select: { esleme: true } });
    esleme = onceki ? eslemeCoz(JSON.stringify(onceki.esleme), sutunSayisi) : null;
  }
  esleme ??= eslemeBul(basliklar);
  const sutunlar = Array.from({ length: sutunSayisi }, (_, i) => ({
    ad: String(basliklar[i] ?? "").trim() || `${i + 1}. sütun`,
    ornek: tablo.slice(b + 1, b + 12).map((s) => (s[i] instanceof Date ? (s[i] as Date).toISOString().slice(0, 10) : String(s[i] ?? "").trim())).find(Boolean)?.slice(0, 40) ?? "",
  }));
  const yeterli = eslemeYeterli(esleme);
  const okuma = yeterli ? satirlariOku(tablo, b, esleme) : null;
  const izler = okuma ? izleriUret(hesap.id, okuma.gelenler) : [];
  const kayitli = new Set((await prisma.bankaSatiri.findMany({ where: { iz: { in: izler } }, select: { iz: true } })).map((x) => x.iz));
  return { dosya, hesap, esleme, sutunlar, yeterli, okuma, izler, kayitli, imza };
}

export type YuklemeOnizlemesi = {
  sutunlar: { ad: string; ornek: string }[];
  esleme: Esleme;
  yeterli: boolean;
  yeni: number;
  yeniToplam: number;
  tekrar: number;
  cikan: number;
  okunamayan: { satir: number; metin: string }[];
  yonBilinmiyor: boolean;
  ilkTarih: string | null;
  sonTarih: string | null;
  ornekler: OkunanSatir[];
};

// 1. adım: dosyayı okur ve ne yapılacağını gösterir; hiçbir şey kaydetmez.
export async function yuklemeOnizle(fd: FormData): Promise<{ hata: string } | YuklemeOnizlemesi> {
  try {
    await yetkili();
    const h = await hazirla(fd);
    const yeniler = (h.okuma?.gelenler ?? []).filter((_, i) => !h.kayitli.has(h.izler[i]));
    return {
      sutunlar: h.sutunlar,
      esleme: h.esleme,
      yeterli: h.yeterli,
      yeni: yeniler.length,
      yeniToplam: yeniler.reduce((t, s) => t + s.tutar, 0),
      tekrar: h.kayitli.size,
      cikan: h.okuma?.cikanSayisi ?? 0,
      okunamayan: h.okuma?.okunamayan ?? [],
      yonBilinmiyor: h.okuma?.yonBilinmiyor ?? false,
      ilkTarih: h.okuma?.ilkTarih ?? null,
      sonTarih: h.okuma?.sonTarih ?? null,
      ornekler: yeniler.slice(0, 5),
    };
  } catch (e) {
    return { hata: hataMetni(e, "Dosya okunamadı.") };
  }
}

// 2. adım: gelen paraları TASLAK olarak kaydeder. Hesaplara dokunmaz.
export async function yuklemeKaydet(fd: FormData): Promise<{ hata?: string; mesaj?: string }> {
  try {
    const k = await yetkili();
    const h = await hazirla(fd);
    if (!h.okuma || !h.okuma.ilkTarih) throw new Error("Tarih ve tutar sütunları seçilmeden kaydedilemez.");
    const { gelenler, cikanSayisi, ilkTarih, sonTarih } = h.okuma;
    const yeniler = gelenler.map((s, i) => ({ s, iz: h.izler[i] })).filter((x) => !h.kayitli.has(x.iz));
    const adet = await prisma.$transaction(async (tx) => {
      const y = await tx.bankaYuklemesi.create({
        data: {
          dosyaAdi: h.dosya.name.slice(0, 200),
          hesapId: h.hesap.id,
          imza: h.imza,
          esleme: h.esleme,
          satirSayisi: yeniler.length,
          tekrarSayisi: gelenler.length - yeniler.length,
          cikanSayisi,
          ilkTarih: new Date(ilkTarih),
          sonTarih: new Date(sonTarih ?? ilkTarih),
          kullaniciId: k.kullaniciId,
          kullaniciAdi: k.adSoyad,
        },
      });
      const r = await tx.bankaSatiri.createMany({
        data: yeniler.map(({ s, iz }) => ({ yuklemeId: y.id, hesapId: h.hesap.id, iz, tarih: new Date(s.tarih), saat: s.saat, tutar: s.tutar, gonderen: s.gonderen, aciklama: s.aciklama, referans: s.referans, tur: turTahmini(s) })),
        skipDuplicates: true,
      });
      if (r.count !== yeniler.length) await tx.bankaYuklemesi.update({ where: { id: y.id }, data: { satirSayisi: r.count, tekrarSayisi: gelenler.length - r.count } });
      return r.count;
    });
    yenile();
    return { mesaj: adet > 0 ? `${adet} ödeme taslak tabloya eklendi.` : "Bu listedeki bütün ödemeler zaten kayıtlıydı; yeni satır eklenmedi." };
  } catch (e) {
    return { hata: hataMetni(e, "Kaydedilemedi.") };
  }
}

// Yanlış dosya/hesap yüklendiyse: henüz hesaba işlenmemiş satırların tamamı kaldırılır; dosya yeniden yüklenebilir.
export async function yuklemeGeriAl(id: string): Promise<{ hata?: string; mesaj?: string }> {
  try {
    const k = await yetkili();
    const n = await prisma.$transaction(async (tx) => {
      const kilit = await tx.bankaYuklemesi.updateMany({ where: { id, durum: "AKTIF" }, data: { durum: "GERI_ALINDI", geriAlan: k.adSoyad, geriAlmaTarihi: new Date() } });
      if (kilit.count === 0) throw new Error("Bu yükleme zaten geri alınmış.");
      const islenen = await tx.bankaSatiri.count({ where: { yuklemeId: id, OR: [{ durum: "ISLENDI" }, { gelenOdemeId: { not: null } }] } });
      if (islenen > 0) throw new Error(`Bu yüklemeden ${islenen} ödeme hesaba işlenmiş. Önce onları tek tek geri alın.`);
      return (await tx.bankaSatiri.deleteMany({ where: { yuklemeId: id } })).count;
    });
    yenile();
    return { mesaj: `Yükleme geri alındı, ${n} taslak satır kaldırıldı.` };
  } catch (e) {
    return { hata: hataMetni(e, "Geri alınamadı.") };
  }
}

// Vakıfbank dışındaki tahsilatlar (nakit, çek, başka banka): aynı taslak tabloya elle satır.
async function elleAlanlari(fd: FormData) {
  const t = tarihOku(String(fd.get("tarih") ?? ""));
  if (!t) throw new Error("Tarih yazın.");
  if (Date.parse(t.tarih) > Date.now() + 86400000) throw new Error("Tarih ileri bir gün olamaz.");
  const ham = String(fd.get("tutar") ?? "").trim();
  // ParaGirdisi noktalı ondalık gönderir (1234.5); elle yazılan Türkçe biçim de kabul edilir.
  const tutar = /^\d+(\.\d{1,2})?$/.test(ham) ? Number(ham) : tutarOku(ham);
  if (!tutar || tutar <= 0) throw new Error("Tutar sıfırdan büyük olmalıdır.");
  const hesap = await prisma.paraHesabi.findUnique({ where: { id: String(fd.get("hesapId") ?? "") } });
  if (!hesap) throw new Error("Paranın geldiği hesabı seçin.");
  const gonderen = String(fd.get("gonderen") ?? "").trim().slice(0, 200) || null;
  const aciklama = String(fd.get("aciklama") ?? "").trim().slice(0, 1000) || null;
  if (!gonderen && !aciklama) throw new Error("Gönderen kişiyi ya da açıklamayı yazın.");
  return { hesapId: hesap.id, tarih: new Date(t.tarih), tutar, gonderen, aciklama, tur: turTahmini({ gonderen, aciklama }) };
}

export async function elleEkle(fd: FormData): Promise<{ hata?: string; mesaj?: string }> {
  try {
    const k = await yetkili();
    await prisma.bankaSatiri.create({
      data: { ...(await elleAlanlari(fd)), iz: `elle|${crypto.randomUUID()}`, gecmis: [{ t: simdi(), kim: k.adSoyad, ne: "Elle eklendi" }] },
    });
    yenile();
    return { mesaj: "Ödeme taslak tabloya eklendi." };
  } catch (e) {
    return { hata: hataMetni(e, "Eklenemedi.") };
  }
}

// Yanlış tarih, tutar ya da kişi: yalnız elle eklenmiş ve henüz hesaba işlenmemiş satır düzeltilir.
export async function elleDuzelt(id: string, fd: FormData): Promise<{ hata?: string; mesaj?: string }> {
  try {
    const k = await yetkili();
    const s = await prisma.bankaSatiri.findUnique({ where: { id } });
    if (!s || s.yuklemeId) throw new Error("Yalnız elle eklenmiş satır düzeltilebilir.");
    const yeni = await elleAlanlari(fd);
    const eski = `${s.tarih.toISOString().slice(0, 10).split("-").reverse().join(".")}, ${Number(s.tutar).toLocaleString("tr-TR")} TL, ${s.gonderen ?? s.aciklama ?? ""}`;
    const r = await prisma.bankaSatiri.updateMany({ where: { id, durum: "TASLAK", gelenOdemeId: null }, data: { ...yeni, gecmis: izEkle(s, k.adSoyad, `Düzeltildi. Önceki: ${eski}`) } });
    if (r.count === 0) throw new Error("Bu satır hesaba işlenmiş. Önce Gelen Paralar'da işlemi geri alın.");
    yenile();
    return { mesaj: "Satır düzeltildi." };
  } catch (e) {
    return { hata: hataMetni(e, "Düzeltilemedi.") };
  }
}

// ---------- Satır işlemleri ----------

type Hedef = { dosyaId: string | null; musteriId?: string; tur?: string | null; bildirimId?: string };
export type IslemSonucu = { hata?: string; mesaj?: string; musteriler?: { id: string; ad: string }[] };

async function satiriIsle(k: { kullaniciId: string; adSoyad: string }, s: BankaSatiri, h: Hedef) {
  const tur = h.tur && (TAHSILAT_TURLERI as readonly string[]).includes(h.tur) ? h.tur : null;
  await prisma.$transaction(async (tx) => {
    const kilit = await tx.bankaSatiri.updateMany({ where: { id: s.id, durum: "TASLAK" }, data: { durum: "ISLENDI" } });
    if (kilit.count === 0) throw new Error("Bu satır az önce başka biri tarafından işlendi. Sayfayı yenileyin.");
    const dosya = h.dosyaId ? await tx.davaDosyasi.findUnique({ where: { id: h.dosyaId }, select: { dosyaNo: true, tur: { select: { kod: true } } } }) : null;
    if (h.dosyaId && !dosya) throw new Error("Dosya bulunamadı.");
    const sebep = [tur, s.aciklama].filter(Boolean).join(" · ") || "Banka listesinden";
    const oncekiId = s.gelenOdemeId ?? h.bildirimId ?? null;
    const onceki = oncekiId ? await tx.gelenOdemeKaydi.findUnique({ where: { id: oncekiId } }) : null;
    let acildi = false;
    let o;
    if (onceki) {
      if (onceki.durum === "TEYIT_EDILDI") throw new Error("Eşleşen Tahsilat Bildirimi bu arada teyit edilmiş. Sayfayı yenileyin.");
      if ((await tx.bankaSatiri.count({ where: { gelenOdemeId: onceki.id, id: { not: s.id } } })) > 0) throw new Error("Bu Tahsilat Bildirimi başka bir banka satırına bağlı. Sayfayı yenileyin.");
      if (!onceki.tutar.equals(s.tutar)) throw new Error("Tahsilat Bildirimi'nin tutarı banka satırından farklı. Bildirimi Para Trafiği ekranında düzeltin.");
      acildi = s.kayitAcildi && s.gelenOdemeId === onceki.id;
      o = await tx.gelenOdemeKaydi.update({
        where: { id: onceki.id },
        data: { dosyaId: h.dosyaId, musteriId: h.musteriId ?? null, hesapId: s.hesapId, tarih: s.tarih, odeyenAdi: onceki.odeyenAdi ?? s.gonderen, aciklama: acildi ? sebep : onceki.aciklama?.trim() || sebep },
      });
      await tx.is.updateMany({
        where: { kaynak: { in: [`odeme-hesap:${o.id}`, `odeme-sebep:${o.id}`] }, durum: { not: "TAMAMLANDI" } },
        data: { durum: "TAMAMLANDI", tamamlanmaTarihi: new Date(), guncellemeTarihi: new Date() },
      });
    } else {
      acildi = true;
      o = await tx.gelenOdemeKaydi.create({
        data: { tarih: s.tarih, tutar: s.tutar, odeyenAdi: s.gonderen, aciklama: sebep, hesapId: s.hesapId, dosyaId: h.dosyaId, musteriId: h.musteriId ?? null, olusturanId: k.kullaniciId },
      });
    }
    await tx.bankaSatiri.update({
      where: { id: s.id },
      data: {
        gelenOdemeId: o.id,
        kayitAcildi: acildi,
        dosyaId: h.dosyaId,
        tur,
        // Objekt İcraW yalnız icra dosyaları için tutulur; gerekirse satırdan değiştirilir.
        objekt: dosya?.tur?.kod === "icra_dosyasi" ? "BEKLIYOR" : "GEREKMEZ",
        gecmis: izEkle(s, k.adSoyad, h.dosyaId ? `Dosyaya işlendi (${dosya?.dosyaNo ?? "esas no yok"})` : "Para Havuzu'na alındı"),
      },
    });
    await odemeyiHesabaYaz(tx, o, { kullaniciId: k.kullaniciId, not: `Tahsilat Yönetimi'nden ${s.yuklemeId ? "banka listesiyle" : "elle eklenen satırla"} işlendi (${k.adSoyad}, ${new Date().toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" })}).` });
    return { bildiren: acildi ? null : o.olusturanId, odemeId: o.id };
  }).then(async ({ bildiren, odemeId }) => {
    if (bildiren && bildiren !== k.kullaniciId) {
      await pushGonder([bildiren], { baslik: "✅ Ödeme teyit edildi", metin: `${Number(s.tutar).toLocaleString("tr-TR")} TL${s.gonderen ? ` — ${s.gonderen}` : ""}`.slice(0, 180), url: "/kokpit/hizli-veri-girisi/para-trafigi", etiket: `odeme-${odemeId}` });
    }
  });
}

const dosyaMuvekkilleri = async (dosyaId: string) =>
  (await prisma.dosyaMuvekkili.findMany({ where: { dosyaId }, select: { musteri: { select: { id: true, adSoyadUnvan: true } } } })).map((m) => ({ id: m.musteri.id, ad: m.musteri.adSoyadUnvan }));

export async function satirIsle(id: string, h: Hedef): Promise<IslemSonucu> {
  try {
    const k = await yetkili();
    const s = await prisma.bankaSatiri.findUnique({ where: { id } });
    if (!s) throw new Error("Satır bulunamadı.");
    let musteriId: string | undefined;
    if (h.dosyaId) {
      const m = await dosyaMuvekkilleri(h.dosyaId);
      if (m.length === 0) throw new Error("Bu dosyada müvekkil kayıtlı değil; önce dosyaya müvekkil ekleyin.");
      musteriId = m.length === 1 ? m[0].id : m.find((x) => x.id === h.musteriId)?.id;
      if (!musteriId) return { musteriler: m };
    }
    await satiriIsle(k, s, { ...h, musteriId });
    yenile(h.dosyaId);
    return { mesaj: h.dosyaId ? "Dosyaya işlendi." : "Para Havuzu'na alındı." };
  } catch (e) {
    return { hata: hataMetni(e, "İşlenemedi.") };
  }
}

// Kesin eşleşenlerin hepsini tek tıkla işler. Eşleşmeyi sunucu yeniden hesaplar; ekrandaki eski öneriye güvenmez.
export async function kesinleriIsle(gorulen: { id: string; dosyaId: string }[]): Promise<IslemSonucu> {
  try {
    const k = await yetkili();
    const istenen = new Map(gorulen.slice(0, 500).map((g) => [g.id, g.dosyaId]));
    const satirlar = await prisma.bankaSatiri.findMany({ where: { durum: "TASLAK" } });
    const oneriler = await onerileriHesapla(satirlar);
    let n = 0;
    const hatalar: string[] = [];
    for (const s of satirlar) {
      const o = oneriler.get(s.id);
      const dosyaId = istenen.get(s.id);
      if (!dosyaId || o?.tur !== "KESIN" || o.adaylar[0].dosyaId !== dosyaId) continue;
      const m = await dosyaMuvekkilleri(dosyaId);
      if (m.length !== 1) continue;
      try {
        await satiriIsle(k, s, { dosyaId, musteriId: m[0].id, tur: s.tur, bildirimId: o.bildirimId });
        n++;
      } catch (e) {
        hatalar.push(`${s.gonderen ?? "?"}: ${hataMetni(e, "işlenemedi")}`);
      }
    }
    revalidatePath("/kokpit", "layout");
    const kalan = istenen.size - n - hatalar.length;
    return {
      mesaj: `${n} ödeme dosyasına işlendi.${kalan > 0 ? ` ${kalan} satırın eşleşmesi değiştiği için size bırakıldı.` : ""}`,
      ...(hatalar.length > 0 ? { hata: `İşlenemeyenler: ${hatalar.join("; ")}` } : {}),
    };
  } catch (e) {
    return { hata: hataMetni(e, "İşlenemedi.") };
  }
}

// Ödeme daha önce Kokpit'e elle girilmiş: yeni kayıt açmadan satırı o kayda bağlar (çift kayıt olmaz).
export async function mevcudaBagla(id: string, anahtar: string): Promise<IslemSonucu> {
  try {
    const k = await yetkili();
    const s = await prisma.bankaSatiri.findUnique({ where: { id } });
    if (!s || s.durum !== "TASLAK") throw new Error("Satır artık taslak değil. Sayfayı yenileyin.");
    const o = (await onerileriHesapla([s])).get(id);
    if (o?.mevcut?.anahtar !== anahtar) throw new Error("Eşleşen kayıt değişmiş. Sayfayı yenileyin.");
    const dosya = o.mevcut.dosyaId ? await prisma.davaDosyasi.findUnique({ where: { id: o.mevcut.dosyaId }, select: { tur: { select: { kod: true } } } }) : null;
    const r = await prisma.bankaSatiri.updateMany({
      where: { id, durum: "TASLAK" },
      data: { durum: "ISLENDI", mevcutKayit: anahtar, dosyaId: o.mevcut.dosyaId, objekt: dosya?.tur?.kod === "icra_dosyasi" ? "BEKLIYOR" : "GEREKMEZ", gecmis: izEkle(s, k.adSoyad, "Kokpit'te zaten kayıtlıydı, o kayda bağlandı") },
    });
    if (r.count === 0) throw new Error("Satır artık taslak değil. Sayfayı yenileyin.");
    yenile(o.mevcut.dosyaId);
    return { mesaj: "Mevcut kayda bağlandı, yeni kayıt açılmadı." };
  } catch (e) {
    return { hata: hataMetni(e, "Bağlanamadı.") };
  }
}

export async function tahsilatDegil(id: string): Promise<IslemSonucu> {
  try {
    const k = await yetkili();
    const s = await prisma.bankaSatiri.findUnique({ where: { id } });
    if (!s) throw new Error("Satır bulunamadı.");
    if (s.gelenOdemeId) throw new Error("Bu satırın teyit bekleyen bir ödeme kaydı var; önce o kaydı Para Trafiği ekranından silin.");
    const r = await prisma.bankaSatiri.updateMany({ where: { id, durum: "TASLAK" }, data: { durum: "TAHSILAT_DEGIL", gecmis: izEkle(s, k.adSoyad, "Tahsilat değil olarak ayrıldı") } });
    if (r.count === 0) throw new Error("Satır artık taslak değil. Sayfayı yenileyin.");
    yenile();
    return { mesaj: "Tahsilat değil olarak ayrıldı." };
  } catch (e) {
    return { hata: hataMetni(e, "İşlem yapılamadı.") };
  }
}

// Geri al: hesaba yazılan kayıt geri çekilir, satır yeniden karar bekler.
export async function satirGeriAl(id: string): Promise<IslemSonucu> {
  try {
    const k = await yetkili();
    const s = await prisma.bankaSatiri.findUnique({ where: { id } });
    if (!s) throw new Error("Satır bulunamadı.");
    if (s.durum === "TASLAK") throw new Error("Bu satır zaten karar bekliyor.");
    await prisma.$transaction(async (tx) => {
      const o = s.gelenOdemeId ? await tx.gelenOdemeKaydi.findUnique({ where: { id: s.gelenOdemeId } }) : null;
      if (o?.durum === "TEYIT_EDILDI") await odemeyiHesaptanGeriCek(tx, o, k.kullaniciId, `Tahsilat Yönetimi'nden geri alındı (${k.adSoyad}, ${new Date().toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" })})`);
      if (o && s.kayitAcildi) await tx.gelenOdemeKaydi.delete({ where: { id: o.id } });
      await tx.bankaSatiri.update({
        where: { id },
        data: { durum: "TASLAK", dosyaId: null, gelenOdemeId: null, kayitAcildi: false, mevcutKayit: null, objekt: "GEREKMEZ", gecmis: izEkle(s, k.adSoyad, `Geri alındı${s.objekt === "ISLENDI" ? " (Objekt'e işlenmişti)" : ""}`) },
      });
    });
    yenile(s.dosyaId);
    return { mesaj: s.objekt === "ISLENDI" ? "Geri alındı. Bu ödeme Objekt'e de işlenmişti; oradaki kaydı ayrıca düzeltin." : "Geri alındı, satır yeniden karar bekliyor." };
  } catch (e) {
    return { hata: hataMetni(e, "Geri alınamadı.") };
  }
}

export async function objektIsaretle(id: string, objekt: "BEKLIYOR" | "ISLENDI" | "GEREKMEZ"): Promise<IslemSonucu> {
  try {
    const k = await yetkili();
    if (!["BEKLIYOR", "ISLENDI", "GEREKMEZ"].includes(objekt)) throw new Error("Geçersiz seçim.");
    const s = await prisma.bankaSatiri.findUnique({ where: { id } });
    if (!s || s.durum !== "ISLENDI") throw new Error("Önce ödemeyi Kokpit'e işleyin.");
    const ne = { BEKLIYOR: "Objekt bekliyor", ISLENDI: "Objekt'e işlendi", GEREKMEZ: "Objekt gerekmez" }[objekt];
    await prisma.bankaSatiri.update({ where: { id }, data: { objekt, gecmis: izEkle(s, k.adSoyad, ne) } });
    yenile();
    return { mesaj: `${ne} olarak işaretlendi.` };
  } catch (e) {
    return { hata: hataMetni(e, "İşaretlenemedi.") };
  }
}

// Yalnız elle eklenmiş ve işlenmemiş satır silinir; banka listesinden gelen satır silinmez, "tahsilat değil" denir.
export async function elleSatiriSil(id: string): Promise<IslemSonucu> {
  try {
    await yetkili();
    const r = await prisma.bankaSatiri.deleteMany({ where: { id, yuklemeId: null, durum: "TASLAK", gelenOdemeId: null } });
    if (r.count === 0) throw new Error("Yalnız elle eklenmiş, işlenmemiş satır silinebilir.");
    yenile();
    return { mesaj: "Satır silindi." };
  } catch (e) {
    return { hata: hataMetni(e, "Silinemedi.") };
  }
}

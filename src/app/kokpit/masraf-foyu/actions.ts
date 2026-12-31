"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici, gercekKullanici } from "@/core/auth/mevcut-kullanici";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { foyGorevleriniGuncelle } from "./gorev";
import { GORUNUMLER, GORUNUM_ANAHTARI, ISLEMCI_ANAHTARI } from "./sabitler";
import { toplam } from "./hesap";
import { foyDurumu } from "./veri";

type Sonuc = { hata?: string; id?: string };
type Iz = { t: string; kim: string; ozet: string };
const iz = (kim: string, ozet: string): Iz => ({ t: new Date().toISOString(), kim, ozet });
const izle = (eski: unknown, yeni: Iz) => [...(Array.isArray(eski) ? (eski as Iz[]) : []), yeni];

async function kim() {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Oturum gerekli.");
  const g = await gercekKullanici();
  const ad = g && g.kullaniciId !== k.kullaniciId ? `${g.adSoyad} (${k.adSoyad} adına)` : k.adSoyad;
  // Masraf foyu yoneticisi: sistem yoneticisi ya da finans yetkilisi; herkesin foyunu gorur ve isler.
  return { id: k.kullaniciId, ad, yonetici: await ekonomiDuzenleyebilirMi() };
}

// sahipGerekli=false: sunulmus foyde finans yetkilisi ve veri girisi yapacak kisi de erisir.
async function foyuYukle(foyId: string, sahipGerekli = true) {
  const u = await kim();
  const foy = await prisma.masrafFoyu.findUnique({ where: { id: foyId }, include: { satirlar: true } });
  if (!foy) throw new Error("Föy bulunamadı.");
  const finans = await ekonomiDuzenleyebilirMi();
  const sahip = u.yonetici || foy.kisiId === u.id;
  if (sahipGerekli ? !sahip : !(sahip || finans || foy.islemciId === u.id)) throw new Error("Bu föy size ait değil.");
  return { u, foy, finans, sahip };
}

// Teslim edilmis foyde yalniz finansin sorun bildirdigi satir degistirilebilir.
function degistirilebilir(foy: { durum: string }, s: { finansSorunu: string | null }) {
  if (!s.finansSorunu) acikFoy(foy);
}

// Sunulmus foyde satir duzeltilince dondurulan hesap yeniden alinir.
async function sonrasi(foyId: string) {
  const foy = await prisma.masrafFoyu.findUnique({ where: { id: foyId }, include: { satirlar: true } });
  if (foy?.durum === "TESLIM") {
    const d = await foyDurumu({ ...foy, durum: "TASLAK" }, toplam(foy.satirlar));
    await prisma.masrafFoyu.update({ where: { id: foyId }, data: { teslimAvans: d.alinan, teslimOnceki: d.devreden, teslimBakiye: d.bakiye } });
  }
  await foyGorevleriniGuncelle(foyId);
  revalidatePath("/kokpit/masraf-foyu", "layout");
}

function acikFoy(foy: { durum: string }) {
  if (foy.durum === "TESLIM") throw new Error("Föy teslim edildi. Değiştirmek için önce 'Teslimi geri al' deyin.");
}

const hata = (e: unknown, varsayilan: string): Sonuc => ({ hata: e instanceof Error ? e.message : varsayilan });
const tutarOku = (s: string) => {
  const n = Number(s.replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) throw new Error("Tutar sıfırdan büyük bir sayı olmalı.");
  return n;
};
const kes = (s: string | undefined, n: number) => (s ?? "").trim().slice(0, n) || null;

export async function foyAc(donem: string, kisiId?: string, etiket?: string): Promise<Sonuc> {
  try {
    const u = await kim();
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(donem)) throw new Error("Dönemi seçin.");
    let hedefId = u.id;
    let hedefAd = u.ad.split(" (")[0];
    if (kisiId && kisiId !== u.id) {
      if (!u.yonetici) throw new Error("Başkası adına föy yalnız yönetici açabilir.");
      const h = await prisma.kullanici.findUnique({ where: { id: kisiId }, select: { id: true, adSoyad: true } });
      if (!h) throw new Error("Kişi bulunamadı.");
      hedefId = h.id;
      hedefAd = h.adSoyad;
    }
    const var_ = await prisma.masrafFoyu.findFirst({ where: { kisiId: hedefId, donem, etiket: kes(etiket, 30) } });
    if (var_) return { id: var_.id };
    const f = await prisma.masrafFoyu.create({
      data: { kisiId: hedefId, kisiAdi: hedefAd, donem, etiket: kes(etiket, 30), iz: [iz(u.ad, "Föy açıldı")] },
    });
    revalidatePath("/kokpit/masraf-foyu");
    return { id: f.id };
  } catch (e) {
    return hata(e, "Föy açılamadı.");
  }
}

export type SatirGirdisi = {
  tarih?: string;
  aciklama: string;
  tutar: string;
  siklik?: string;
  isTuru?: string;
  dokum?: { kalem: string; tutar: string; not?: string }[];
  anaTur?: string;
  altTur?: string;
  isKonusu?: string;
  muvekkil?: string;
  karsiTaraf?: string;
  dosyaBilgisi?: string;
  teyitGerekli?: boolean;
};

function satirVerisi(g: SatirGirdisi) {
  // Aciklama bos birakilirsa secilen tur aciklama olur (ayni bilgiyi iki kez yazdirmamak icin).
  const aciklama = g.aciklama.trim() || g.altTur?.trim() || g.anaTur?.trim();
  if (!aciklama) throw new Error("Ana tür seçin ya da masraf çeşidini yazın.");
  // Tarih bilinmiyorsa satir yine girilir; "teyit gerekli" isaretlenir (sonradan tamamlanir).
  const tarih = g.tarih ? new Date(g.tarih) : null;
  if (tarih && Number.isNaN(tarih.getTime())) throw new Error("Tarih geçersiz.");
  // Dokum varsa satir tutari dokumun toplamidir (elle tutar yazilmaz).
  const dokum = (g.dokum ?? []).filter((d) => d.kalem.trim() || d.tutar.trim()).map((d) => {
    if (!d.kalem.trim()) throw new Error("Döküm kaleminin adını yazın.");
    return { kalem: d.kalem.trim().slice(0, 120), tutar: tutarOku(d.tutar), not: kes(d.not, 200) };
  });
  const isTuru = ["DURUSMA", "HACIZ", "SAHA", "BURO", "DIGER"].includes(g.isTuru ?? "") ? g.isTuru! : null;
  return {
    tarih,
    aciklama: aciklama.slice(0, 500),
    // Turu gondermeyen giris (dokum paneli) kayitli turu silmez.
    ...(g.anaTur === undefined ? {} : { anaTur: kes(g.anaTur, 80), altTur: kes(g.altTur, 80) }),
    isTuru,
    dokum,
    tutar: dokum.length ? Math.round(dokum.reduce((a, d) => a + d.tutar, 0) * 100) / 100 : tutarOku(g.tutar),
    siklik: g.siklik === "TEKRAR" || g.siklik === "TEK" ? g.siklik : null,
    isKonusu: kes(g.isKonusu, 200),
    muvekkil: kes(g.muvekkil, 200),
    karsiTaraf: kes(g.karsiTaraf, 200),
    dosyaBilgisi: kes(g.dosyaBilgisi, 300),
    teyitGerekli: !!g.teyitGerekli || !tarih,
  };
}

export async function satirEkle(foyId: string, g: SatirGirdisi): Promise<Sonuc> {
  try {
    const { u, foy } = await foyuYukle(foyId);
    acikFoy(foy);
    const v = satirVerisi(g);
    await prisma.masrafFoyuSatiri.create({
      data: { foyId, ...v, sira: foy.satirlar.length, iz: [iz(u.ad, "Eklendi")] },
    });
    revalidatePath(`/kokpit/masraf-foyu/${foyId}`);
    return {};
  } catch (e) {
    return hata(e, "Eklenemedi.");
  }
}

// Duzeltme: eski deger izde kalir.
export async function satirDuzelt(satirId: string, g: SatirGirdisi): Promise<Sonuc> {
  try {
    const s = await prisma.masrafFoyuSatiri.findUnique({ where: { id: satirId } });
    if (!s) throw new Error("Satır bulunamadı.");
    const { u, foy } = await foyuYukle(s.foyId);
    degistirilebilir(foy, s);
    const v = satirVerisi(g);
    const eski = `${s.tutar} "${s.aciklama}" ${s.tarih ? s.tarih.toISOString().slice(0, 10) : "tarihsiz"} döküm:${JSON.stringify(s.dokum)}`;
    await prisma.masrafFoyuSatiri.update({ where: { id: satirId }, data: { ...v, finansSorunu: null, finansSorunEden: null, islendiZamani: null, islendiEden: null, iz: izle(s.iz, iz(u.ad, `Düzeltildi (eski: ${eski})${s.finansSorunu ? `; finans sorunu giderildi: ${s.finansSorunu}` : ""}`)) } });
    await sonrasi(s.foyId);
    return {};
  } catch (e) {
    return hata(e, "Düzeltilemedi.");
  }
}

// Silme yok: iptal edilir, toplama girmez; ayni dugmeyle geri alinir.
export async function satirIptalDegistir(satirId: string): Promise<Sonuc> {
  try {
    const s = await prisma.masrafFoyuSatiri.findUnique({ where: { id: satirId } });
    if (!s) throw new Error("Satır bulunamadı.");
    const { u, foy } = await foyuYukle(s.foyId);
    // Sorunlu satir teslim sonrasi iptal edildiyse geri alinabilsin diye sorun metni korunur.
    degistirilebilir(foy, s);
    const iptal = !s.iptalZamani;
    await prisma.masrafFoyuSatiri.update({
      where: { id: satirId },
      data: { iptalZamani: iptal ? new Date() : null, iptalEden: iptal ? u.ad : null, iz: izle(s.iz, iz(u.ad, iptal ? "İptal edildi" : "İptal geri alındı")) },
    });
    await sonrasi(s.foyId);
    return {};
  } catch (e) {
    return hata(e, "İşlem yapılamadı.");
  }
}

export async function teyitTamamla(satirId: string, tarih: string): Promise<Sonuc> {
  try {
    const s = await prisma.masrafFoyuSatiri.findUnique({ where: { id: satirId } });
    if (!s) throw new Error("Satır bulunamadı.");
    const { u, foy } = await foyuYukle(s.foyId);
    acikFoy(foy);
    const t = new Date(tarih);
    if (Number.isNaN(t.getTime())) throw new Error("Tarih geçersiz.");
    await prisma.masrafFoyuSatiri.update({ where: { id: satirId }, data: { tarih: t, teyitGerekli: false, iz: izle(s.iz, iz(u.ad, "Tarih teyit edildi")) } });
    revalidatePath(`/kokpit/masraf-foyu/${s.foyId}`);
    return {};
  } catch (e) {
    return hata(e, "Kaydedilemedi.");
  }
}

// Onceki aydaki "tekrar eden" kalemleri bu foye getirir (ayni aciklama varsa atlar).
export async function tekrarEdenleriGetir(foyId: string): Promise<Sonuc & { eklenen?: number }> {
  try {
    const { u, foy } = await foyuYukle(foyId);
    acikFoy(foy);
    const onceki = await prisma.masrafFoyu.findFirst({
      where: { kisiId: foy.kisiId, donem: { lt: foy.donem } },
      orderBy: [{ donem: "desc" }, { olusturmaTarihi: "desc" }],
      include: { satirlar: true },
    });
    if (!onceki) throw new Error("Önceki föy yok.");
    const mevcut = new Set(foy.satirlar.filter((s) => !s.iptalZamani).map((s) => s.aciklama.toLowerCase()));
    const yeniler = onceki.satirlar.filter((s) => s.siklik === "TEKRAR" && !s.iptalZamani && !mevcut.has(s.aciklama.toLowerCase()));
    if (!yeniler.length) return { eklenen: 0 };
    await prisma.masrafFoyuSatiri.createMany({
      data: yeniler.map((s, i) => ({
        foyId, aciklama: s.aciklama, anaTur: s.anaTur, altTur: s.altTur, tutar: s.tutar, siklik: "TEKRAR", teyitGerekli: false,
        tarih: null, sira: foy.satirlar.length + i, iz: [iz(u.ad, "Önceki ayın tekrar eden kaleminden getirildi")],
      })),
    });
    revalidatePath(`/kokpit/masraf-foyu/${foyId}`);
    return { eklenen: yeniler.length };
  } catch (e) {
    return hata(e, "Getirilemedi.");
  }
}

// "Onayla ve sun": foy sahibinin onayi. Hesap dondurulur; veri girisi yapacak kisiye ve finans yetkililerine gorev duser.
export async function teslimEt(foyId: string, islemciId: string, baglanti: string): Promise<Sonuc> {
  try {
    const { u, foy } = await foyuYukle(foyId);
    acikFoy(foy);
    const islemci = await prisma.kullanici.findFirst({ where: { id: islemciId, aktifMi: true }, select: { id: true, adSoyad: true } });
    if (!islemci) throw new Error("Veri girişini yapacak kişiyi seçin.");
    const b = baglanti.trim();
    if (b && !/^https?:\/\//i.test(b)) throw new Error("Bağlantı http(s):// ile başlamalı (boş bırakılabilir).");
    const acik = foy.satirlar.filter((s) => !s.iptalZamani && s.teyitGerekli).length;
    const finanscilar = await prisma.kullanici.findMany({ where: { aktifMi: true, finansYetkilisiMi: true }, select: { adSoyad: true }, orderBy: { adSoyad: "asc" } });
    const teslimAlan = [...new Set([islemci.adSoyad, ...finanscilar.map((f) => f.adSoyad)])].join(", ");
    const d = await foyDurumu({ ...foy, durum: "TASLAK" }, toplam(foy.satirlar));
    await prisma.masrafFoyu.update({
      where: { id: foyId },
      data: {
        teslimAvans: d.alinan, teslimOnceki: d.devreden, teslimBakiye: d.bakiye,
        durum: "TESLIM", teslimTarihi: new Date(), teslimAlan, teslimBaglanti: b || null, islemciId: islemci.id,
        finansOnayZamani: null, finansOnaylayan: null,
        iz: izle(foy.iz, iz(u.ad, `Onaylanıp sunuldu: ${teslimAlan}; güncel avans ${d.bakiye}${acik ? ` (${acik} satır teyit bekliyor)` : ""}`)),
      },
    });
    const anahtar = { sahip: u.id, anahtar: ISLEMCI_ANAHTARI };
    await prisma.ekranTercihi.upsert({ where: { sahip_anahtar: anahtar }, create: { ...anahtar, deger: islemci.id }, update: { deger: islemci.id } });
    await foyGorevleriniGuncelle(foyId);
    revalidatePath("/kokpit/masraf-foyu", "layout");
    return {};
  } catch (e) {
    return hata(e, "Sunulamadı.");
  }
}

export async function teslimiGeriAl(foyId: string): Promise<Sonuc> {
  try {
    const { u, foy, finans } = await foyuYukle(foyId, false);
    if (foy.durum !== "TESLIM") throw new Error("Föy zaten sunulmamış.");
    if (foy.finansOnayZamani && !finans) throw new Error("Finans onayladı. Geri almayı finans yetkilisi yapabilir.");
    if (!finans && foy.kisiId !== u.id) throw new Error("Geri almayı föy sahibi ya da finans yetkilisi yapabilir.");
    await prisma.masrafFoyu.update({
      where: { id: foyId },
      data: { durum: "TASLAK", teslimAvans: null, teslimOnceki: null, teslimBakiye: null, finansOnayZamani: null, finansOnaylayan: null, iz: izle(foy.iz, iz(u.ad, `Sunum geri alındı (sunulan: ${foy.teslimAlan ?? "-"})`)) },
    });
    await foyGorevleriniGuncelle(foyId);
    revalidatePath("/kokpit/masraf-foyu", "layout");
    return {};
  } catch (e) {
    return hata(e, "Geri alınamadı.");
  }
}

// Finans yetkilisinin foy onayi; onay=false ile geri alinir. Acik sorun varken onaylanamaz.
export async function finansOnayi(foyId: string, onay: boolean): Promise<Sonuc> {
  try {
    const { u, foy, finans } = await foyuYukle(foyId, false);
    if (!finans) throw new Error("Onayı finans yetkilisi verebilir.");
    if (foy.durum !== "TESLIM") throw new Error("Föy henüz sunulmadı.");
    if (onay && foy.satirlar.some((s) => !s.iptalZamani && s.finansSorunu)) throw new Error("Sorunlu kalem varken onaylanamaz.");
    await prisma.masrafFoyu.update({
      where: { id: foyId },
      data: { finansOnayZamani: onay ? new Date() : null, finansOnaylayan: onay ? u.ad : null, iz: izle(foy.iz, iz(u.ad, onay ? "Finans onayı verildi" : "Finans onayı geri alındı")) },
    });
    await foyGorevleriniGuncelle(foyId);
    revalidatePath("/kokpit/masraf-foyu", "layout");
    return {};
  } catch (e) {
    return hata(e, "Kaydedilemedi.");
  }
}

// Tek kalemde sorun bildirme; bos metin sorunu kaldirir.
export async function finansSorunBildir(satirId: string, metin: string): Promise<Sonuc> {
  try {
    const s = await prisma.masrafFoyuSatiri.findUnique({ where: { id: satirId } });
    if (!s) throw new Error("Satır bulunamadı.");
    const { u, foy, finans } = await foyuYukle(s.foyId, false);
    if (!finans) throw new Error("Sorunu finans yetkilisi bildirebilir.");
    if (foy.durum !== "TESLIM") throw new Error("Föy henüz sunulmadı.");
    const sorun = kes(metin, 300);
    await prisma.masrafFoyuSatiri.update({
      where: { id: satirId },
      data: { finansSorunu: sorun, finansSorunEden: sorun ? u.ad : null, iz: izle(s.iz, iz(u.ad, sorun ? `Finans sorun bildirdi: ${sorun}` : "Finans sorunu kaldırdı")) },
    });
    if (sorun && foy.finansOnayZamani) {
      await prisma.masrafFoyu.update({ where: { id: foy.id }, data: { finansOnayZamani: null, finansOnaylayan: null, iz: izle(foy.iz, iz(u.ad, "Sorun bildirildiği için finans onayı kalktı")) } });
    }
    await foyGorevleriniGuncelle(s.foyId);
    revalidatePath("/kokpit/masraf-foyu", "layout");
    return {};
  } catch (e) {
    return hata(e, "Kaydedilemedi.");
  }
}

// Veri girisi yapan kisinin "girildi" isareti (geri alinabilir).
export async function girildiDegistir(satirId: string): Promise<Sonuc> {
  try {
    const s = await prisma.masrafFoyuSatiri.findUnique({ where: { id: satirId } });
    if (!s) throw new Error("Satır bulunamadı.");
    const { u, foy, finans } = await foyuYukle(s.foyId, false);
    if (!finans && foy.islemciId !== u.id) throw new Error("Bu işareti veri girişini yapan kişi ya da finans yetkilisi koyar.");
    if (foy.durum !== "TESLIM") throw new Error("Föy henüz sunulmadı.");
    const isaretle = !s.islendiZamani;
    await prisma.masrafFoyuSatiri.update({
      where: { id: satirId },
      data: { islendiZamani: isaretle ? new Date() : null, islendiEden: isaretle ? u.ad : null, iz: izle(s.iz, iz(u.ad, isaretle ? "Girişi yapıldı" : "Giriş işareti kaldırıldı")) },
    });
    await foyGorevleriniGuncelle(s.foyId);
    revalidatePath("/kokpit/masraf-foyu", "layout");
    return {};
  } catch (e) {
    return hata(e, "Kaydedilemedi.");
  }
}

export async function gorunumSec(gorunum: string): Promise<Sonuc> {
  try {
    const u = await kim();
    if (!GORUNUMLER.some((g) => g.k === gorunum)) throw new Error("Bilinmeyen görünüm.");
    const anahtar = { sahip: u.id, anahtar: GORUNUM_ANAHTARI };
    await prisma.ekranTercihi.upsert({ where: { sahip_anahtar: anahtar }, create: { ...anahtar, deger: gorunum }, update: { deger: gorunum } });
    return {};
  } catch (e) {
    return hata(e, "Kaydedilemedi.");
  }
}

// ---------------- Avans Defteri ----------------
export type AvansGirdisi = { tur?: "AVANS" | "ACILIS"; tarih: string; tutar: string; aciklama?: string; mecra?: string };

function avansVerisi(g: AvansGirdisi) {
  const tur = g.tur === "ACILIS" ? "ACILIS" : "AVANS";
  const tarih = new Date(g.tarih);
  if (!g.tarih || Number.isNaN(tarih.getTime())) throw new Error("Avansın alındığı tarihi seçin.");
  let tutar: number;
  if (tur === "ACILIS") {
    tutar = Number(g.tutar.replace(/\./g, "").replace(",", "."));
    if (!Number.isFinite(tutar) || tutar === 0) throw new Error("Açılış/düzeltme tutarı sıfırdan farklı olmalı (eksi olabilir).");
  } else tutar = tutarOku(g.tutar);
  const mecra = kes(g.mecra, 60);
  if (tur === "AVANS" && !mecra) throw new Error("Avansın mecrasını seçin (banka, nakit vb.).");
  return { tur, tarih, tutar, mecra, aciklama: kes(g.aciklama, 300) };
}

async function kisiyiBelirle(kisiId?: string) {
  const u = await kim();
  if (!kisiId || kisiId === u.id) return { u, id: u.id, ad: u.ad.split(" (")[0] };
  if (!u.yonetici) throw new Error("Başkası adına avans yalnız yönetici girebilir.");
  const h = await prisma.kullanici.findUnique({ where: { id: kisiId }, select: { id: true, adSoyad: true } });
  if (!h) throw new Error("Kişi bulunamadı.");
  return { u, id: h.id, ad: h.adSoyad };
}

export async function avansEkle(g: AvansGirdisi, kisiId?: string): Promise<Sonuc> {
  try {
    const k = await kisiyiBelirle(kisiId);
    const v = avansVerisi(g);
    await prisma.masrafAvansi.create({ data: { kisiId: k.id, kisiAdi: k.ad, ...v, iz: [iz(k.u.ad, "Girildi")] } });
    revalidatePath("/kokpit/masraf-foyu", "layout");
    return {};
  } catch (e) {
    return hata(e, "Eklenemedi.");
  }
}

async function avansYukle(id: string) {
  const u = await kim();
  const a = await prisma.masrafAvansi.findUnique({ where: { id } });
  if (!a) throw new Error("Kayıt bulunamadı.");
  if (!u.yonetici && a.kisiId !== u.id) throw new Error("Bu kayıt size ait değil.");
  return { u, a };
}

// Duzeltme: eski deger izde kalir. Teslim edilmis foylerin dondurulmus hesabi etkilenmez.
export async function avansDuzelt(id: string, g: AvansGirdisi): Promise<Sonuc> {
  try {
    const { u, a } = await avansYukle(id);
    const v = avansVerisi(g);
    await prisma.masrafAvansi.update({
      where: { id },
      data: { ...v, iz: izle(a.iz, iz(u.ad, `Düzeltildi (eski: ${a.tutar}, ${a.tarih.toISOString().slice(0, 10)}, ${a.mecra ?? "mecrasız"}, "${a.aciklama ?? ""}")`)) },
    });
    revalidatePath("/kokpit/masraf-foyu", "layout");
    return {};
  } catch (e) {
    return hata(e, "Düzeltilemedi.");
  }
}

export async function avansIptalDegistir(id: string): Promise<Sonuc> {
  try {
    const { u, a } = await avansYukle(id);
    const iptal = !a.iptalZamani;
    await prisma.masrafAvansi.update({
      where: { id },
      data: { iptalZamani: iptal ? new Date() : null, iptalEden: iptal ? u.ad : null, iz: izle(a.iz, iz(u.ad, iptal ? "İptal edildi" : "İptal geri alındı")) },
    });
    revalidatePath("/kokpit/masraf-foyu", "layout");
    return {};
  } catch (e) {
    return hata(e, "İşlem yapılamadı.");
  }
}

// Devreden avans: yanlis girilirse ayni yerden duzeltilir; eski deger izde kalir.
export async function devirKaydet(donem: string, tutar: string, kisiId?: string): Promise<Sonuc> {
  try {
    const k = await kisiyiBelirle(kisiId);
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(donem)) throw new Error("Hangi aydan itibaren olduğunu seçin.");
    const n = Number(tutar.replace(/\./g, "").replace(",", ".").replace("−", "-"));
    if (!tutar.trim() || !Number.isFinite(n)) throw new Error("Tutarı yazın (büro size borçluysa eksi).");
    const anahtar = { kisiId: k.id, donem };
    const eski = await prisma.masrafDevri.findUnique({ where: { kisiId_donem: anahtar } });
    const kayit = izle(eski?.iz, iz(k.u.ad, eski ? `Devreden avans düzeltildi (eski: ${eski.tutar})` : "Devreden avans girildi"));
    await prisma.masrafDevri.upsert({ where: { kisiId_donem: anahtar }, create: { ...anahtar, tutar: n, iz: kayit }, update: { tutar: n, iz: kayit } });
    revalidatePath("/kokpit/masraf-foyu", "layout");
    return {};
  } catch (e) {
    return hata(e, "Kaydedilemedi.");
  }
}

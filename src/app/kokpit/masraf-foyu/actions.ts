"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici, gercekKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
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
  return { id: k.kullaniciId, ad, yonetici: silebilirMi(k.rol) };
}

async function foyuYukle(foyId: string) {
  const u = await kim();
  const foy = await prisma.masrafFoyu.findUnique({ where: { id: foyId }, include: { satirlar: true } });
  if (!foy) throw new Error("Föy bulunamadı.");
  if (!u.yonetici && foy.kisiId !== u.id) throw new Error("Bu föy size ait değil.");
  return { u, foy };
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
  isKonusu?: string;
  muvekkil?: string;
  karsiTaraf?: string;
  dosyaBilgisi?: string;
  teyitGerekli?: boolean;
};

function satirVerisi(g: SatirGirdisi) {
  if (!g.aciklama.trim()) throw new Error("Açıklama yazın.");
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
    aciklama: g.aciklama.trim().slice(0, 500),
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
    acikFoy(foy);
    const v = satirVerisi(g);
    const eski = `${s.tutar} "${s.aciklama}" ${s.tarih ? s.tarih.toISOString().slice(0, 10) : "tarihsiz"} döküm:${JSON.stringify(s.dokum)}`;
    await prisma.masrafFoyuSatiri.update({ where: { id: satirId }, data: { ...v, iz: izle(s.iz, iz(u.ad, `Düzeltildi (eski: ${eski})`)) } });
    revalidatePath(`/kokpit/masraf-foyu/${s.foyId}`);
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
    acikFoy(foy);
    const iptal = !s.iptalZamani;
    await prisma.masrafFoyuSatiri.update({
      where: { id: satirId },
      data: { iptalZamani: iptal ? new Date() : null, iptalEden: iptal ? u.ad : null, iz: izle(s.iz, iz(u.ad, iptal ? "İptal edildi" : "İptal geri alındı")) },
    });
    revalidatePath(`/kokpit/masraf-foyu/${s.foyId}`);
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
        foyId, aciklama: s.aciklama, tutar: s.tutar, siklik: "TEKRAR", teyitGerekli: false,
        tarih: null, sira: foy.satirlar.length + i, iz: [iz(u.ad, "Önceki ayın tekrar eden kaleminden getirildi")],
      })),
    });
    revalidatePath(`/kokpit/masraf-foyu/${foyId}`);
    return { eklenen: yeniler.length };
  } catch (e) {
    return hata(e, "Getirilemedi.");
  }
}

export async function teslimEt(foyId: string, teslimAlan: string, baglanti: string): Promise<Sonuc> {
  try {
    const { u, foy } = await foyuYukle(foyId);
    acikFoy(foy);
    if (!teslimAlan.trim()) throw new Error("Teslim alan kişiyi yazın.");
    const b = baglanti.trim();
    if (b && !/^https?:\/\//i.test(b)) throw new Error("Bağlantı http(s):// ile başlamalı (boş bırakılabilir).");
    const acik = foy.satirlar.filter((s) => !s.iptalZamani && s.teyitGerekli).length;
    const d = await foyDurumu({ ...foy, durum: "TASLAK" }, toplam(foy.satirlar));
    await prisma.masrafFoyu.update({
      where: { id: foyId },
      data: {
        teslimAvans: d.avans, teslimOnceki: d.onceki, teslimBakiye: d.bakiye,
        durum: "TESLIM", teslimTarihi: new Date(), teslimAlan: teslimAlan.trim().slice(0, 100), teslimBaglanti: b || null,
        iz: izle(foy.iz, iz(u.ad, `Teslim edildi: ${teslimAlan.trim()}, güncel avans ${d.bakiye}${acik ? ` (${acik} satır teyit bekliyor)` : ""}`)),
      },
    });
    revalidatePath(`/kokpit/masraf-foyu/${foyId}`);
    revalidatePath("/kokpit/masraf-foyu");
    return {};
  } catch (e) {
    return hata(e, "Teslim edilemedi.");
  }
}

export async function teslimiGeriAl(foyId: string): Promise<Sonuc> {
  try {
    const { u, foy } = await foyuYukle(foyId);
    if (foy.durum !== "TESLIM") throw new Error("Föy zaten teslim edilmemiş.");
    await prisma.masrafFoyu.update({
      where: { id: foyId },
      data: { durum: "TASLAK", teslimAvans: null, teslimOnceki: null, teslimBakiye: null, iz: izle(foy.iz, iz(u.ad, `Teslim geri alındı (teslim alan: ${foy.teslimAlan ?? "-"})`)) },
    });
    revalidatePath(`/kokpit/masraf-foyu/${foyId}`);
    revalidatePath("/kokpit/masraf-foyu");
    return {};
  } catch (e) {
    return hata(e, "Geri alınamadı.");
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
  return { tur, tarih, tutar, aciklama: kes(g.aciklama, 300), mecra: kes(g.mecra, 60) };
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
      data: { ...v, iz: izle(a.iz, iz(u.ad, `Düzeltildi (eski: ${a.tutar}, ${a.tarih.toISOString().slice(0, 10)}, "${a.aciklama ?? ""}", mecra: "${a.mecra ?? ""}")`)) },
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

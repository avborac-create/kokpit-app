"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { pushGonder } from "@/core/bildirim/push";
import { IZIN_TURLERI, isGunuSay, izYaz, tarihMetni, trTarih, turAdi, type Iz } from "./hesap";
import { bakiyeleriGetir, durusmaCakismalari } from "./veri";

type Sonuc = { hata?: string; tamam?: boolean };
const SAYFA = "/kokpit/personel-izin";
const TARIH = /^\d{4}-\d{2}-\d{2}$/;
const BELGE_AZAMI = 4 * 1024 * 1024;
const BELGE_TURLERI = ["application/pdf", "image/jpeg", "image/png"];

async function giris() {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Oturum bulunamadı.");
  return { ...k, yonetici: k.rol === "YONETICI" };
}

const hataMetni = (e: unknown) => (e instanceof Error ? e.message : "İşlem yapılamadı.");
const iz = (a: unknown): Iz[] => (Array.isArray(a) ? (a as Iz[]) : []);

async function yoneticilereBildir(baslik: string, metin: string, haric: string) {
  const y = await prisma.kullanici.findMany({ where: { rol: "YONETICI", aktifMi: true, id: { not: haric } }, select: { id: true } });
  if (y.length) await pushGonder(y.map((x) => x.id), { baslik, metin, url: SAYFA });
}

// Ayni kisinin etkin (beklayen/onayli) baska iziniyle tarih cakismasi var mi.
async function cakisanVarMi(kullaniciId: string, bas: string, bit: string, haricId?: string) {
  const c = await prisma.izinTalebi.findFirst({
    where: { kullaniciId, durum: { in: ["BEKLIYOR", "ONAYLANDI"] }, baslangic: { lte: new Date(bit) }, bitis: { gte: new Date(bas) }, ...(haricId ? { id: { not: haricId } } : {}) },
    select: { baslangic: true, bitis: true },
  });
  return c ? `${trTarih(tarihMetni(c.baslangic))} - ${trTarih(tarihMetni(c.bitis))} tarihli başka bir izin kaydıyla çakışıyor.` : null;
}

export type TalepGirdisi = {
  kullaniciId?: string; // bos = giris yapan; yonetici baskasi adina girebilir
  tur: string;
  baslangic: string;
  bitis: string;
  yarimGun: boolean;
  gerekce: string;
  vekilId: string;
  iletisim: string;
  gunSayisi?: number; // yalniz yonetici elle belirleyebilir
};

export async function izinTalepEt(g: TalepGirdisi): Promise<Sonuc> {
  try {
    const k = await giris();
    const hedefId = g.kullaniciId && g.kullaniciId !== k.kullaniciId ? g.kullaniciId : k.kullaniciId;
    if (hedefId !== k.kullaniciId && !k.yonetici) throw new Error("Başkası adına izin girme yetkiniz yok.");
    if (!IZIN_TURLERI.some((t) => t.k === g.tur)) throw new Error("İzin türünü seçin.");
    if (!TARIH.test(g.baslangic) || !TARIH.test(g.bitis)) throw new Error("Başlangıç ve bitiş tarihini girin.");
    if (g.bitis < g.baslangic) throw new Error("Bitiş tarihi başlangıçtan önce olamaz.");
    const hesaplanan = isGunuSay(g.baslangic, g.bitis, g.yarimGun);
    const gun = k.yonetici && g.gunSayisi && g.gunSayisi > 0 ? g.gunSayisi : hesaplanan;
    if (gun <= 0) throw new Error("Seçilen günlerin hepsi hafta sonu ya da resmi tatil; iş günü yok.");
    const cakisma = await cakisanVarMi(hedefId, g.baslangic, g.bitis);
    if (cakisma) throw new Error(cakisma);
    if (g.vekilId && g.vekilId === hedefId) throw new Error("Yerine bakacak kişi izne çıkan kişi olamaz.");
    const hedef = await prisma.kullanici.findUnique({ where: { id: hedefId }, select: { adSoyad: true } });
    if (!hedef) throw new Error("Personel bulunamadı.");
    const adina = hedefId !== k.kullaniciId;
    const kayit = await prisma.izinTalebi.create({
      data: {
        kullaniciId: hedefId,
        olusturanId: k.kullaniciId,
        tur: g.tur,
        baslangic: new Date(g.baslangic),
        bitis: new Date(g.bitis),
        yarimGun: g.yarimGun && g.baslangic === g.bitis,
        gunSayisi: gun,
        gerekce: g.gerekce.trim().slice(0, 1000) || null,
        vekilId: g.vekilId || null,
        iletisim: g.iletisim.trim().slice(0, 200) || null,
        gecmis: [izYaz(k.adSoyad, adina ? `Talep ${hedef.adSoyad} adına girildi` : "Talep oluşturuldu")] as never,
      },
      select: { id: true },
    });
    const cakisan = (await durusmaCakismalari([{ anahtar: "x", kullaniciId: hedefId, baslangic: g.baslangic, bitis: g.bitis }])).get("x") ?? [];
    await yoneticilereBildir("İzin talebi", `${hedef.adSoyad}: ${turAdi(g.tur)}, ${trTarih(g.baslangic)} - ${trTarih(g.bitis)}${cakisan.length ? ` — DİKKAT: ${cakisan.length} duruşma çakışıyor` : ""}`, k.kullaniciId);
    void kayit;
    revalidatePath(SAYFA);
    return { tamam: true };
  } catch (e) {
    return { hata: hataMetni(e) };
  }
}

// Onay / red. Yonetici kendi talebini baska yonetici varken kendisi onaylayamaz.
export async function izinKararVer(id: string, karar: "ONAYLA" | "REDDET", not: string): Promise<Sonuc> {
  try {
    const k = await giris();
    if (!k.yonetici) throw new Error("Yalnız yönetici onaylayabilir.");
    const t = await prisma.izinTalebi.findUnique({ where: { id }, select: { id: true, kullaniciId: true, durum: true, tur: true, baslangic: true, bitis: true, gunSayisi: true, belgeAd: true } });
    if (!t) throw new Error("Kayıt bulunamadı.");
    if (t.durum !== "BEKLIYOR") throw new Error("Bu talep zaten karara bağlanmış. Değiştirmek için önce iptal edin ya da düzeltin.");
    if (t.kullaniciId === k.kullaniciId) {
      const digerYonetici = await prisma.kullanici.count({ where: { rol: "YONETICI", aktifMi: true, id: { not: k.kullaniciId } } });
      if (digerYonetici > 0) throw new Error("Kendi izin talebinizi başka bir yönetici onaylamalı.");
    }
    if (karar === "REDDET" && !not.trim()) throw new Error("Red gerekçesini yazın.");
    const onay = karar === "ONAYLA";
    const kayit = await prisma.izinTalebi.findUnique({ where: { id }, select: { gecmis: true } });
    await prisma.izinTalebi.update({
      where: { id },
      data: {
        durum: onay ? "ONAYLANDI" : "REDDEDILDI",
        kararVerenId: k.kullaniciId,
        kararTarihi: new Date(),
        kararNotu: not.trim().slice(0, 500) || null,
        gecmis: [...iz(kayit?.gecmis), izYaz(k.adSoyad, onay ? "Onaylandı" : `Reddedildi: ${not.trim()}`)] as never,
      },
    });
    if (onay && !t.belgeAd) await belgeGoreviAc(id, t.kullaniciId, k.kullaniciId, t.tur, tarihMetni(t.baslangic), tarihMetni(t.bitis));
    await pushGonder([t.kullaniciId], { baslik: onay ? "İzniniz onaylandı" : "İzin talebiniz reddedildi", metin: `${turAdi(t.tur)}, ${trTarih(tarihMetni(t.baslangic))} - ${trTarih(tarihMetni(t.bitis))}`, url: SAYFA });
    revalidatePath(SAYFA);
    revalidatePath("/kokpit/isler");
    return { tamam: true };
  } catch (e) {
    return { hata: hataMetni(e) };
  }
}

// Onaylanan izinde imzali form henuz yuklenmemisse personele gorev acilir; belge yuklenince otomatik kapanir.
async function belgeGoreviAc(izinId: string, personelId: string, olusturanId: string, tur: string, bas: string, bit: string) {
  const vade = new Date(Date.now() + 3 * 86_400_000);
  const is = await prisma.is.create({
    data: {
      baslik: `İzin formunu imzalayıp yükle (${turAdi(tur)}, ${trTarih(bas)} - ${trTarih(bit)})`,
      aciklama: "Personel > İzin sayfasından formu yazdırın, imzalayın ve imzalı belgeyi yükleyin. Belge yüklenince bu görev kapanır.",
      sorumluId: personelId,
      olusturanId,
      kaynak: `izin:${izinId}`,
      tur: "PARCA",
      sinif: "ANA",
      zamanBaskisi: "TESLIM",
      vade,
    },
    select: { id: true },
  });
  await prisma.izinTalebi.update({ where: { id: izinId }, data: { belgeGoreviId: is.id } });
}

async function goreviKapat(goreviId: string | null) {
  if (!goreviId) return;
  await prisma.is.updateMany({ where: { id: goreviId, durum: { not: "TAMAMLANDI" } }, data: { durum: "TAMAMLANDI", tamamlanmaTarihi: new Date(), guncellemeTarihi: new Date() } });
  revalidatePath("/kokpit/isler");
}

// Silme yok: iptal. Sahibi yalniz bekleyen talebini, yonetici her talebi (onayli dahil) iptal edebilir.
// Onayli yillik izin iptal edilince bakiye otomatik geri gelir.
export async function izinIptal(id: string, neden: string): Promise<Sonuc> {
  try {
    const k = await giris();
    const t = await prisma.izinTalebi.findUnique({ where: { id }, select: { kullaniciId: true, durum: true, gecmis: true, belgeGoreviId: true } });
    if (!t) throw new Error("Kayıt bulunamadı.");
    if (t.durum === "IPTAL") throw new Error("Zaten iptal edilmiş.");
    const sahibi = t.kullaniciId === k.kullaniciId;
    if (!k.yonetici && !(sahibi && t.durum === "BEKLIYOR")) throw new Error("Onaylanmış izni yalnız yönetici iptal edebilir.");
    await prisma.izinTalebi.update({
      where: { id },
      data: { durum: "IPTAL", gecmis: [...iz(t.gecmis), izYaz(k.adSoyad, `İptal edildi${neden.trim() ? `: ${neden.trim()}` : ""} (önceki durum: ${t.durum})`)] as never },
    });
    await goreviKapat(t.belgeGoreviId);
    if (!sahibi) await pushGonder([t.kullaniciId], { baslik: "İzin kaydınız iptal edildi", metin: neden.trim() || "Yönetici iptal etti.", url: SAYFA });
    revalidatePath(SAYFA);
    return { tamam: true };
  } catch (e) {
    return { hata: hataMetni(e) };
  }
}

// Iptal edilen / reddedilen talebi yeniden bekleyen duruma alir (yanlis iptal icin geri alma). Yalniz yonetici.
export async function izinGeriAl(id: string): Promise<Sonuc> {
  try {
    const k = await giris();
    if (!k.yonetici) throw new Error("Yalnız yönetici geri alabilir.");
    const t = await prisma.izinTalebi.findUnique({ where: { id }, select: { kullaniciId: true, durum: true, baslangic: true, bitis: true, gecmis: true } });
    if (!t || (t.durum !== "IPTAL" && t.durum !== "REDDEDILDI")) throw new Error("Yalnız iptal/red edilen kayıt geri alınabilir.");
    const cakisma = await cakisanVarMi(t.kullaniciId, tarihMetni(t.baslangic), tarihMetni(t.bitis), id);
    if (cakisma) throw new Error(cakisma);
    await prisma.izinTalebi.update({ where: { id }, data: { durum: "BEKLIYOR", kararVerenId: null, kararTarihi: null, kararNotu: null, belgeGoreviId: null, gecmis: [...iz(t.gecmis), izYaz(k.adSoyad, `Geri alındı (${t.durum} → onay bekliyor)`)] as never } });
    revalidatePath(SAYFA);
    return { tamam: true };
  } catch (e) {
    return { hata: hataMetni(e) };
  }
}

// Duzeltme: bekleyen talebi sahibi/yonetici, onayli izni yalniz yonetici duzeltir. Onayli kayit onayda kalir, iz yazilir.
export async function izinDuzelt(id: string, g: { tur: string; baslangic: string; bitis: string; yarimGun: boolean; gerekce: string; gunSayisi: number }): Promise<Sonuc> {
  try {
    const k = await giris();
    const t = await prisma.izinTalebi.findUnique({ where: { id }, select: { kullaniciId: true, durum: true, gecmis: true, tur: true, baslangic: true, bitis: true, gunSayisi: true } });
    if (!t) throw new Error("Kayıt bulunamadı.");
    if (t.durum === "IPTAL" || t.durum === "REDDEDILDI") throw new Error("İptal/red edilmiş kayıt düzeltilemez; önce geri alın.");
    const sahibi = t.kullaniciId === k.kullaniciId;
    if (t.durum === "ONAYLANDI" ? !k.yonetici : !(sahibi || k.yonetici)) throw new Error("Bu kaydı düzeltme yetkiniz yok.");
    if (!IZIN_TURLERI.some((x) => x.k === g.tur)) throw new Error("İzin türünü seçin.");
    if (!TARIH.test(g.baslangic) || !TARIH.test(g.bitis) || g.bitis < g.baslangic) throw new Error("Tarihleri kontrol edin.");
    const hesap = isGunuSay(g.baslangic, g.bitis, g.yarimGun);
    const gun = k.yonetici && g.gunSayisi > 0 ? g.gunSayisi : hesap;
    if (gun <= 0) throw new Error("Seçilen aralıkta iş günü yok.");
    const cakisma = await cakisanVarMi(t.kullaniciId, g.baslangic, g.bitis, id);
    if (cakisma) throw new Error(cakisma);
    const eski = `${turAdi(t.tur)} ${trTarih(tarihMetni(t.baslangic))}-${trTarih(tarihMetni(t.bitis))} (${Number(t.gunSayisi)} gün)`;
    const yeni = `${turAdi(g.tur)} ${trTarih(g.baslangic)}-${trTarih(g.bitis)} (${gun} gün)`;
    await prisma.izinTalebi.update({
      where: { id },
      data: { tur: g.tur, baslangic: new Date(g.baslangic), bitis: new Date(g.bitis), yarimGun: g.yarimGun && g.baslangic === g.bitis, gunSayisi: gun, gerekce: g.gerekce.trim().slice(0, 1000) || null, gecmis: [...iz(t.gecmis), izYaz(k.adSoyad, `Düzeltildi: ${eski} → ${yeni}`)] as never },
    });
    revalidatePath(SAYFA);
    return { tamam: true };
  } catch (e) {
    return { hata: hataMetni(e) };
  }
}

// Imzali form yukleme (PDF/JPG/PNG, 4 MB). Yuklenince bagli gorev otomatik kapanir.
export async function izinBelgeYukle(id: string, fd: FormData): Promise<Sonuc> {
  try {
    const k = await giris();
    const dosya = fd.get("dosya");
    if (!(dosya instanceof File) || dosya.size === 0) throw new Error("Bir dosya seçin.");
    if (dosya.size > BELGE_AZAMI) throw new Error("Dosya 4 MB'tan büyük olamaz.");
    if (!BELGE_TURLERI.includes(dosya.type)) throw new Error("Yalnız PDF, JPG ya da PNG yüklenebilir.");
    const t = await prisma.izinTalebi.findUnique({ where: { id }, select: { kullaniciId: true, durum: true, gecmis: true, belgeGoreviId: true } });
    if (!t) throw new Error("Kayıt bulunamadı.");
    if (t.durum === "IPTAL" || t.durum === "REDDEDILDI") throw new Error("Bu kayda belge eklenemez.");
    if (t.kullaniciId !== k.kullaniciId && !k.yonetici) throw new Error("Bu kayda belge ekleme yetkiniz yok.");
    const bayt = Buffer.from(await dosya.arrayBuffer());
    await prisma.izinTalebi.update({
      where: { id },
      data: { belgeAd: dosya.name.slice(0, 150), belgeTur: dosya.type, belgeIcerik: bayt, belgeTarihi: new Date(), gecmis: [...iz(t.gecmis), izYaz(k.adSoyad, `İmzalı belge yüklendi: ${dosya.name.slice(0, 80)}`)] as never },
    });
    await goreviKapat(t.belgeGoreviId);
    revalidatePath(SAYFA);
    return { tamam: true };
  } catch (e) {
    return { hata: hataMetni(e) };
  }
}

export async function iseGirisKaydet(kullaniciId: string, tarih: string): Promise<Sonuc> {
  try {
    const k = await giris();
    if (!k.yonetici) throw new Error("Yalnız yönetici değiştirebilir.");
    if (tarih && !TARIH.test(tarih)) throw new Error("Tarihi kontrol edin.");
    await prisma.kullanici.update({ where: { id: kullaniciId }, data: { iseGirisTarihi: tarih ? new Date(tarih) : null } });
    revalidatePath(SAYFA);
    return { tamam: true };
  } catch (e) {
    return { hata: hataMetni(e) };
  }
}

export async function unvanKaydet(kullaniciId: string, unvan: string): Promise<Sonuc> {
  try {
    const k = await giris();
    if (!k.yonetici) throw new Error("Yalnız yönetici değiştirebilir.");
    await prisma.kullanici.update({ where: { id: kullaniciId }, data: { unvan: unvan.trim().slice(0, 80) || null } });
    revalidatePath(SAYFA);
    return { tamam: true };
  } catch (e) {
    return { hata: hataMetni(e) };
  }
}

// Elle hak ekleme/dusme (devreden izin, duzeltme). Silinmez, iptal edilebilir.
export async function hakDuzeltmesiEkle(kullaniciId: string, gun: number, aciklama: string): Promise<Sonuc> {
  try {
    const k = await giris();
    if (!k.yonetici) throw new Error("Yalnız yönetici ekleyebilir.");
    if (!gun || Math.abs(gun) > 60) throw new Error("Gün sayısı 0 olamaz ve 60'ı aşamaz.");
    if (!aciklama.trim()) throw new Error("Açıklama yazın (ör. 2025'ten devreden).");
    await prisma.izinHakDuzeltmesi.create({ data: { kullaniciId, gun, aciklama: aciklama.trim().slice(0, 200), olusturanId: k.kullaniciId } });
    revalidatePath(SAYFA);
    return { tamam: true };
  } catch (e) {
    return { hata: hataMetni(e) };
  }
}

export async function hakDuzeltmesiIptal(id: string): Promise<Sonuc> {
  try {
    const k = await giris();
    if (!k.yonetici) throw new Error("Yalnız yönetici iptal edebilir.");
    await prisma.izinHakDuzeltmesi.update({ where: { id }, data: { iptalEdildi: true } });
    revalidatePath(SAYFA);
    return { tamam: true };
  } catch (e) {
    return { hata: hataMetni(e) };
  }
}

// Talep formunda tarih secilince canli duruşma cakismasi uyarisi.
export async function durusmaUyarisi(kullaniciId: string, baslangic: string, bitis: string): Promise<string[]> {
  const k = await giris();
  const hedef = kullaniciId || k.kullaniciId;
  if (hedef !== k.kullaniciId && !k.yonetici) return [];
  if (!TARIH.test(baslangic) || !TARIH.test(bitis || baslangic)) return [];
  return (await durusmaCakismalari([{ anahtar: "x", kullaniciId: hedef, baslangic, bitis: bitis || baslangic }])).get("x") ?? [];
}

// Ekranda "kalan" onizlemesi icin.
export async function kalanBakiye(kullaniciId: string): Promise<number | null> {
  const k = await giris();
  if (kullaniciId !== k.kullaniciId && !k.yonetici) return null;
  const b = (await bakiyeleriGetir([kullaniciId])).get(kullaniciId);
  return b ? b.kalan - b.bekleyen : null;
}

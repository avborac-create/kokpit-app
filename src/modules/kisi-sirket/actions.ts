"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { secenekleriGetir } from "@/core/secenek/secenek-service";
import { eksikBilgiGoreviOlustur } from "@/core/unvan/unvan-gorevi";
import { telefonuDuzenle } from "@/modules/musteri/lib/telefon";
import { kimlikNoAdi } from "@/core/metin/kimlik-no";

async function girisYap() {
  const k = await mevcutKullanici();
  if (!k) throw new Error("Oturum bulunamadı.");
  return k;
}

function metin(formData: FormData, alan: string): string | null {
  const d = String(formData.get(alan) ?? "").trim();
  return d || null;
}

// B: bir kaydi (ör. sirket) bir kisiye bagla; kaldirilabilir (bag silinir, kayit silinmez).
export async function bagliKisiAyarla(musteriId: string, formData: FormData) {
  await girisYap();
  const kisiId = metin(formData, "kisiId");
  if (kisiId === musteriId) throw new Error("Bir kayıt kendine bağlanamaz.");
  // Dongu onleme: secilen kisi zaten bu kayda bagliysa kabul etme.
  if (kisiId) {
    const kisi = await prisma.musteri.findUnique({ where: { id: kisiId }, select: { bagliKisiId: true } });
    if (kisi?.bagliKisiId === musteriId) throw new Error("Bu kişi zaten bu kayda bağlı; karşılıklı bağ kurulamaz.");
  }
  await prisma.musteri.update({
    where: { id: musteriId },
    data: { bagliKisiId: kisiId, bagliSifat: kisiId ? metin(formData, "sifat") : null },
  });
  revalidatePath(`/kokpit/musteriler/${musteriId}`);
  revalidatePath("/kokpit/dava-dosyalari");
}

function sifatBirlestir(eski: string | null, yeni: string | null): string | null {
  const hepsi = [...(eski ?? "").split(" + "), ...(yeni ?? "").split(" + ")].map((x) => x.trim()).filter(Boolean);
  const tekil = hepsi.filter((x, i) => hepsi.findIndex((y) => y.toLocaleLowerCase("tr-TR") === x.toLocaleLowerCase("tr-TR")) === i);
  return tekil.length ? tekil.join(" + ") : null;
}

type EkBilgi = { ad: string; deger: string };

function ekBilgileriOku(formData: FormData): EkBilgi[] {
  const adlar = formData.getAll("ekAd").map(String);
  const degerler = formData.getAll("ekDeger").map(String);
  return adlar
    .map((ad, i) => ({ ad: ad.trim(), deger: (degerler[i] ?? "").trim() }))
    .filter((e) => e.ad && e.deger);
}

function ekBilgileriCoz(v: unknown): EkBilgi[] {
  return Array.isArray(v) ? (v as EkBilgi[]).filter((e) => e && typeof e.ad === "string") : [];
}

// C: dosyaya ilgili kisi ekle (taraf degil; sifat serbest metin).
async function ilgiliKisiEkleIc(dosyaId: string, formData: FormData) {
  const k = await girisYap();
  let musteriId = metin(formData, "musteriId");
  // Listede olmayan kişi elle yazılabilir: kayıt açılır, eksik bilgi için görev düşer (sonradan tamamlanınca kapanır).
  const yeniAd = metin(formData, "yeniAd");
  if (!musteriId && yeniAd) {
    const ad = yeniAd.toLocaleUpperCase("tr-TR");
    const mevcut = await prisma.musteri.findFirst({ where: { adSoyadUnvan: ad }, select: { id: true } });
    if (mevcut) {
      musteriId = mevcut.id;
    } else {
      const tuzel = metin(formData, "yeniTip") === "tuzel_kisi";
      const [tipler, durumlar] = await Promise.all([secenekleriGetir("musteri_tipi"), secenekleriGetir("musteri_durumu")]);
      const tip = tipler.find((t) => t.kod === (tuzel ? "tuzel_kisi" : "gercek_kisi"));
      const durum = durumlar.find((d) => /aktif/i.test(d.kod) || /aktif/i.test(d.etiket)) ?? durumlar[0];
      if (!tip || !durum) throw new Error("Müvekkil tipi/durumu listesi bulunamadı.");
      const m = await prisma.musteri.create({ data: { adSoyadUnvan: ad, tipId: tip.id, durumId: durum.id } });
      await eksikBilgiGoreviOlustur({ ad, eksikler: ["Telefon", "Adres", kimlikNoAdi(tuzel)], kayitId: m.id, kullaniciId: k.kullaniciId });
      musteriId = m.id;
    }
  }
  if (!musteriId) throw new Error("Kişi seçilmedi ya da adı yazılmadı.");
  // Telefon ve e-posta: kisinin kendi kaydina islenir (bos alanlari doldurur, var olani ezmez).
  const telHam = metin(formData, "telefon");
  if (telHam && telHam.replace(/\D/g, "").length > 0) {
    const sonuc = telefonuDuzenle(telHam, "");
    if ("hata" in sonuc) throw new Error(`Telefon: ${sonuc.hata}`);
    const zaten = await prisma.musteriTelefonu.findFirst({ where: { musteriId, telefon: sonuc.deger }, select: { id: true } });
    if (!zaten) {
      const sayi = await prisma.musteriTelefonu.count({ where: { musteriId } });
      await prisma.musteriTelefonu.create({ data: { musteriId, siraNo: sayi, telefon: sonuc.deger, telefonTipi: sonuc.tip, sifat: metin(formData, "sifat") } });
    }
  }
  const eposta = metin(formData, "eposta");
  if (eposta) {
    const m = await prisma.musteri.findUnique({ where: { id: musteriId }, select: { eposta: true } });
    if (m && !m.eposta) await prisma.musteri.update({ where: { id: musteriId }, data: { eposta } });
  }
  const ek = ekBilgileriOku(formData);
  const var_ = await prisma.dosyaIlgiliKisi.findFirst({ where: { dosyaId, musteriId, kaldirmaTarihi: null } });
  if (var_) {
    await prisma.dosyaIlgiliKisi.update({
      where: { id: var_.id },
      data: { sifat: sifatBirlestir(var_.sifat, metin(formData, "sifat")), ...(ek.length ? { ekBilgiler: [...ekBilgileriCoz(var_.ekBilgiler), ...ek] } : {}) },
    });
  } else {
    await prisma.dosyaIlgiliKisi.create({ data: { dosyaId, musteriId, sifat: metin(formData, "sifat"), ekBilgiler: ek.length ? ek : undefined, ekleyenId: k.kullaniciId } });
  }
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
  revalidatePath("/kokpit/dava-dosyalari");
}

export type IlgiliKisiEkleSonucu = { hata?: string; tamam?: number } | undefined;

// Dogrulama hatalari throw yerine mesaj olarak doner (canli ortamda throw edilen mesaj gizlenir, kullanici hatayi goremezdi).
export async function ilgiliKisiEkle(dosyaId: string, onceki: IlgiliKisiEkleSonucu, formData: FormData): Promise<IlgiliKisiEkleSonucu> {
  try {
    await ilgiliKisiEkleIc(dosyaId, formData);
    return { tamam: (onceki?.tamam ?? 0) + 1 };
  } catch (e) {
    console.error("ilgiliKisiEkle", e);
    return { hata: e instanceof Error && e.message ? e.message : "Kayıt eklenemedi.", tamam: onceki?.tamam };
  }
}

// Silmek yerine kaldirma tarihi yazilir (kim/ne zaman izi kalir); "Geri al" ile geri gelir.
export async function ilgiliKisiKaldir(dosyaId: string, kayitId: string) {
  const k = await girisYap();
  await prisma.dosyaIlgiliKisi.update({ where: { id: kayitId }, data: { kaldirmaTarihi: new Date(), kaldiranId: k.kullaniciId } });
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
  revalidatePath("/kokpit/dava-dosyalari");
}

export async function ilgiliKisiGeriAl(dosyaId: string, kayitId: string) {
  await girisYap();
  await prisma.dosyaIlgiliKisi.update({ where: { id: kayitId }, data: { kaldirmaTarihi: null, kaldiranId: null } });
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
  revalidatePath("/kokpit/dava-dosyalari");
}

// Mevcut ilgili kisiye tek bir ek bilgi ekle ya da (deger bos ise) o bilgiyi kaldir; indeks ile duzeltme de yapilir.
export async function ilgiliKisiEkBilgiKaydet(dosyaId: string, kayitId: string, formData: FormData) {
  await girisYap();
  const kayit = await prisma.dosyaIlgiliKisi.findUniqueOrThrow({ where: { id: kayitId }, select: { ekBilgiler: true } });
  const liste = ekBilgileriCoz(kayit.ekBilgiler);
  const sira = metin(formData, "sira");
  const ad = metin(formData, "ekAd");
  const deger = metin(formData, "ekDeger");
  if (sira !== null) {
    const i = Number(sira);
    if (!Number.isInteger(i) || i < 0 || i >= liste.length) throw new Error("Bilgi bulunamadı.");
    if (formData.get("sil")) liste.splice(i, 1);
    else if (ad && deger) liste[i] = { ad, deger };
  } else if (ad && deger) {
    liste.push({ ad, deger });
  }
  await prisma.dosyaIlgiliKisi.update({ where: { id: kayitId }, data: { ekBilgiler: liste } });
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

// Mevcut ilgili kisiye sifat ekle (anne + vasi gibi); mevcutlar korunur.
export async function ilgiliKisiSifatEkle(dosyaId: string, kayitId: string, formData: FormData) {
  await girisYap();
  const kayit = await prisma.dosyaIlgiliKisi.findUniqueOrThrow({ where: { id: kayitId }, select: { sifat: true } });
  await prisma.dosyaIlgiliKisi.update({ where: { id: kayitId }, data: { sifat: sifatBirlestir(kayit.sifat, metin(formData, "sifat")) } });
  revalidatePath(`/kokpit/dava-dosyalari/${dosyaId}`);
}

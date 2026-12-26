"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { zorunluGorevleriniEsitle } from "@/modules/dava-dosyasi/lib/genel-zorunlu";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { SATIR_PANEL_ONEKI } from "./satir-kutusu";

// Dosya kartı "Genel" ekranı: yapboz (yerinde düzenlenen) özel paneller ve alanlar.
// Kurallar: mevcut dosya verisine dokunulmaz; silmek yerine gizlenir (geri alınır); her düzenleme iz bırakır.
// Panel/alan TANIMINI (ad, tür, zorunluluk, sıra, gizli) yalnız yönetici değiştirir; alan DEĞERİNİ dosyayı görebilen herkes yazar.

type Sonuc = { ok: true } | { ok: false; hata: string };

const VERI_TURLERI = ["metin", "uzun", "tarih", "sayi", "tutar", "evethayir", "liste", "esnek"] as const;
const ZORUNLULUKLAR = ["ISTEGE_BAGLI", "ENGELLER", "GOREV"] as const;
type Zorunluluk = (typeof ZORUNLULUKLAR)[number];

async function yonetici() {
  const k = await mevcutKullanici();
  if (!k) return { ok: false, hata: "Oturum bulunamadı." } as const;
  if (k.rol !== "YONETICI") return { ok: false, hata: "Bu düzenleme yalnız yönetici içindir." } as const;
  return { ok: true, kullanici: k } as const;
}

// Seçenek listesini temizler: boşları ve yinelenenleri atar.
function secenekJson(secenekler: string[]) {
  return JSON.stringify([...new Set(secenekler.map((x) => x.trim().slice(0, 80)).filter(Boolean))].slice(0, 60));
}

async function iz(islem: string, nesne: string, onceki: unknown, yeni: unknown, kullaniciAdi: string) {
  await prisma.genelDuzenIzi.create({
    data: { islem, nesne, onceki: onceki === undefined ? null : JSON.stringify(onceki), yeni: yeni === undefined ? null : JSON.stringify(yeni), kullaniciAdi },
  });
}

const yenile = () => revalidatePath("/kokpit/dava-dosyalari", "layout");

export async function genelPanelEkle(dosyaTuruKodu: string | null, ad: string): Promise<Sonuc & { id?: string }> {
  const y = await yonetici();
  if (!y.ok) return { ok: false, hata: y.hata };
  const temiz = ad.trim().slice(0, 80);
  if (!temiz) return { ok: false, hata: "Panel adı boş olamaz." };
  const son = await prisma.genelPanelTanimi.aggregate({ where: { dosyaTuruKodu }, _max: { sira: true } });
  const p = await prisma.genelPanelTanimi.create({ data: { dosyaTuruKodu, ad: temiz, sira: (son._max.sira ?? 0) + 1, olusturan: y.kullanici.adSoyad } });
  await iz("panel-ekle", p.id, undefined, { ad: temiz, dosyaTuruKodu }, y.kullanici.adSoyad);
  yenile();
  return { ok: true, id: p.id };
}

// Panel adı, görünürlüğü (gizle/göster) ve sırası. Geri alma = önceki değerlerle aynı işlemi çağırmak.
export async function genelPanelGuncelle(id: string, degisim: { ad?: string; gizli?: boolean; sira?: number }): Promise<Sonuc> {
  const y = await yonetici();
  if (!y.ok) return { ok: false, hata: y.hata };
  const eski = await prisma.genelPanelTanimi.findUnique({ where: { id }, select: { ad: true, gizli: true, sira: true } });
  if (!eski) return { ok: false, hata: "Panel bulunamadı." };
  const veri: { ad?: string; gizli?: boolean; sira?: number } = {};
  if (degisim.ad !== undefined) {
    const t = degisim.ad.trim().slice(0, 80);
    if (!t) return { ok: false, hata: "Panel adı boş olamaz." };
    veri.ad = t;
  }
  if (degisim.gizli !== undefined) veri.gizli = degisim.gizli;
  if (degisim.sira !== undefined) veri.sira = degisim.sira;
  await prisma.genelPanelTanimi.update({ where: { id }, data: veri });
  await iz("panel-guncelle", id, eski, veri, y.kullanici.adSoyad);
  yenile();
  return { ok: true };
}

// İki panelin yerini değiştirir (yukarı/aşağı).
export async function genelPanelYerDegistir(a: string, b: string): Promise<Sonuc> {
  const y = await yonetici();
  if (!y.ok) return { ok: false, hata: y.hata };
  const [pa, pb] = await Promise.all([
    prisma.genelPanelTanimi.findUnique({ where: { id: a }, select: { sira: true } }),
    prisma.genelPanelTanimi.findUnique({ where: { id: b }, select: { sira: true } }),
  ]);
  if (!pa || !pb) return { ok: false, hata: "Panel bulunamadı." };
  await prisma.$transaction([
    prisma.genelPanelTanimi.update({ where: { id: a }, data: { sira: pb.sira } }),
    prisma.genelPanelTanimi.update({ where: { id: b }, data: { sira: pa.sira } }),
  ]);
  await iz("panel-yer", `${a}<->${b}`, { [a]: pa.sira, [b]: pb.sira }, { [a]: pb.sira, [b]: pa.sira }, y.kullanici.adSoyad);
  yenile();
  return { ok: true };
}

export async function genelAlanEkle(panelId: string, ad: string, veriTuru: string, zorunluluk: string, secenekler: string[] = []): Promise<Sonuc & { id?: string }> {
  const y = await yonetici();
  if (!y.ok) return { ok: false, hata: y.hata };
  const temiz = ad.trim().slice(0, 80);
  if (!temiz) return { ok: false, hata: "Alan başlığı boş olamaz." };
  if (!(VERI_TURLERI as readonly string[]).includes(veriTuru)) return { ok: false, hata: "Veri türü geçersiz." };
  if (!(ZORUNLULUKLAR as readonly string[]).includes(zorunluluk)) return { ok: false, hata: "Zorunluluk geçersiz." };
  const son = await prisma.genelAlanTanimi.aggregate({ where: { panelId }, _max: { sira: true } });
  const a = await prisma.genelAlanTanimi.create({
    data: {
      panelId,
      ad: temiz,
      veriTuru,
      zorunluluk: zorunluluk as Zorunluluk,
      sira: (son._max.sira ?? 0) + 1,
      secenekler: veriTuru === "liste" ? secenekJson(secenekler) : null,
    },
  });
  await iz("alan-ekle", a.id, undefined, { ad: temiz, veriTuru, zorunluluk }, y.kullanici.adSoyad);
  yenile();
  return { ok: true, id: a.id };
}

// Dosya Kapağı'nda bir satırın (ör. Karşı Taraf) hemen altına kutu: satıra bağlı gizli panel "satir:<anahtar>" altında tutulur.
export async function genelSatirAlaniEkle(dosyaTuruKodu: string | null, satir: string, ad: string, veriTuru: string): Promise<Sonuc & { id?: string }> {
  const y = await yonetici();
  if (!y.ok) return { ok: false, hata: y.hata };
  if (!/^[A-Za-z]{1,40}$/.test(satir)) return { ok: false, hata: "Satır geçersiz." };
  const panelAd = `${SATIR_PANEL_ONEKI}${satir}`;
  const panel =
    (await prisma.genelPanelTanimi.findFirst({ where: { dosyaTuruKodu, ad: panelAd }, select: { id: true } })) ??
    (await prisma.genelPanelTanimi.create({ data: { dosyaTuruKodu, ad: panelAd, sira: 1000, olusturan: y.kullanici.adSoyad }, select: { id: true } }));
  return genelAlanEkle(panel.id, ad, veriTuru, "ISTEGE_BAGLI");
}

// Alan başlığı, zorunluluğu, gizliliği. Veri türü değişince eski değerler silinmez/dönüştürülmez (olduğu gibi korunur).
export async function genelAlanGuncelle(
  id: string,
  degisim: { ad?: string; zorunluluk?: string; gizli?: boolean; veriTuru?: string; secenekler?: string[] },
): Promise<Sonuc> {
  const y = await yonetici();
  if (!y.ok) return { ok: false, hata: y.hata };
  const eski = await prisma.genelAlanTanimi.findUnique({ where: { id }, select: { ad: true, zorunluluk: true, gizli: true, veriTuru: true, secenekler: true } });
  if (!eski) return { ok: false, hata: "Alan bulunamadı." };
  const veri: { ad?: string; zorunluluk?: Zorunluluk; gizli?: boolean; veriTuru?: string; secenekler?: string } = {};
  if (degisim.ad !== undefined) {
    const t = degisim.ad.trim().slice(0, 80);
    if (!t) return { ok: false, hata: "Alan başlığı boş olamaz." };
    veri.ad = t;
  }
  if (degisim.zorunluluk !== undefined) {
    if (!(ZORUNLULUKLAR as readonly string[]).includes(degisim.zorunluluk)) return { ok: false, hata: "Zorunluluk geçersiz." };
    veri.zorunluluk = degisim.zorunluluk as Zorunluluk;
  }
  if (degisim.veriTuru !== undefined) {
    if (!(VERI_TURLERI as readonly string[]).includes(degisim.veriTuru)) return { ok: false, hata: "Veri türü geçersiz." };
    veri.veriTuru = degisim.veriTuru;
  }
  if (degisim.secenekler !== undefined) veri.secenekler = secenekJson(degisim.secenekler);
  if (degisim.gizli !== undefined) veri.gizli = degisim.gizli;
  await prisma.genelAlanTanimi.update({ where: { id }, data: veri });
  await iz("alan-guncelle", id, eski, veri, y.kullanici.adSoyad);
  yenile();
  return { ok: true };
}

// İki kutunun yerini değiştirir (aynı panel içinde yukarı/aşağı). Geri alma = aynı çağrı.
export async function genelAlanYerDegistir(a: string, b: string): Promise<Sonuc> {
  const y = await yonetici();
  if (!y.ok) return { ok: false, hata: y.hata };
  const sec = { panelId: true, sira: true } as const;
  const [x, z] = await Promise.all([
    prisma.genelAlanTanimi.findUnique({ where: { id: a }, select: sec }),
    prisma.genelAlanTanimi.findUnique({ where: { id: b }, select: sec }),
  ]);
  if (!x || !z || x.panelId !== z.panelId) return { ok: false, hata: "Kutu bulunamadı." };
  await prisma.$transaction([
    prisma.genelAlanTanimi.update({ where: { id: a }, data: { sira: z.sira } }),
    prisma.genelAlanTanimi.update({ where: { id: b }, data: { sira: x.sira } }),
  ]);
  await iz("alan-yer", `${a}<->${b}`, { [a]: x.sira, [b]: z.sira }, { [a]: z.sira, [b]: x.sira }, y.kullanici.adSoyad);
  yenile();
  return { ok: true };
}

// Alan DEĞERİ: dosya bazında. Boş değer kaydı siler. Önceki değer iz kaydında kalır (düzeltme/geri alma).
export async function genelAlanDegeriYaz(alanId: string, dosyaId: string, deger: string): Promise<Sonuc & { onceki?: string | null }> {
  const k = await mevcutKullanici();
  if (!k) return { ok: false, hata: "Oturum bulunamadı." };
  const mevcut = await prisma.genelAlanDegeri.findUnique({ where: { alanId_dosyaId: { alanId, dosyaId } }, select: { deger: true } });
  const temiz = deger.trim().slice(0, 2000);
  if (temiz === (mevcut?.deger ?? "")) return { ok: true, onceki: mevcut?.deger ?? null };
  if (!temiz) await prisma.genelAlanDegeri.delete({ where: { alanId_dosyaId: { alanId, dosyaId } } });
  else
    await prisma.genelAlanDegeri.upsert({
      where: { alanId_dosyaId: { alanId, dosyaId } },
      create: { alanId, dosyaId, deger: temiz, guncelleyen: k.adSoyad },
      update: { deger: temiz, guncelleyen: k.adSoyad },
    });
  await iz("deger-yaz", `${alanId}:${dosyaId}`, mevcut?.deger ?? null, temiz || null, k.adSoyad);
  await zorunluGorevleriniEsitle(dosyaId, false);
  yenile();
  return { ok: true, onceki: mevcut?.deger ?? null };
}

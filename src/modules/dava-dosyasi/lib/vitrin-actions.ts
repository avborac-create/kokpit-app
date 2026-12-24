"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";

// Dosya vitrini: büro standardını yalnız yönetici belirler; her kullanıcı kendi vitrinini kişiselleştirebilir ya da
// "Varsayılana dön" ile kişisel ayarını silebilir. Yalnız görünümdür; dosya verisine dokunmaz. Her değişiklik iz bırakır
// ve eski liste döndürülür (geri al = eski listeyi yeniden kaydetmek).
type Sonuc = { ok: true; onceki: string[] | null } | { ok: false; hata: string };

async function kapsamBul(kapsam: "standart" | "kisisel") {
  const k = await mevcutKullanici();
  if (!k) return { ok: false, hata: "Oturum bulunamadı." } as const;
  if (kapsam === "standart" && k.rol !== "YONETICI") return { ok: false, hata: "Büro standardını yalnız yönetici belirler." } as const;
  return { ok: true, k, anahtar: kapsam === "standart" ? "STANDART" : `K:${k.kullaniciId}` } as const;
}

function oku(j: string | undefined): string[] | null {
  if (!j) return null;
  try {
    const v = JSON.parse(j);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : null;
  } catch {
    return null;
  }
}

export async function vitrinKaydet(kapsam: "standart" | "kisisel", anahtarlar: string[]): Promise<Sonuc> {
  const b = await kapsamBul(kapsam);
  if (!b.ok) return { ok: false, hata: b.hata };
  const temiz = [...new Set(anahtarlar.filter((a) => typeof a === "string" && a.length > 0 && a.length < 80))].slice(0, 40);
  const mevcut = await prisma.vitrinTercihi.findUnique({ where: { kapsam: b.anahtar }, select: { anahtarlar: true } });
  await prisma.vitrinTercihi.upsert({
    where: { kapsam: b.anahtar },
    create: { kapsam: b.anahtar, anahtarlar: JSON.stringify(temiz), guncelleyen: b.k.adSoyad },
    update: { anahtarlar: JSON.stringify(temiz), guncelleyen: b.k.adSoyad },
  });
  await prisma.genelDuzenIzi.create({ data: { islem: "vitrin-kaydet", nesne: b.anahtar, onceki: mevcut?.anahtarlar ?? null, yeni: JSON.stringify(temiz), kullaniciAdi: b.k.adSoyad } });
  revalidatePath("/kokpit/dava-dosyalari", "layout");
  return { ok: true, onceki: oku(mevcut?.anahtarlar) };
}

// Varsayılana dön: kişisel ayarı siler (büro standardına döner); standart için fabrika varsayılanına döner.
export async function vitrinSifirla(kapsam: "standart" | "kisisel"): Promise<Sonuc> {
  const b = await kapsamBul(kapsam);
  if (!b.ok) return { ok: false, hata: b.hata };
  const mevcut = await prisma.vitrinTercihi.findUnique({ where: { kapsam: b.anahtar }, select: { anahtarlar: true } });
  if (mevcut) await prisma.vitrinTercihi.delete({ where: { kapsam: b.anahtar } });
  await prisma.genelDuzenIzi.create({ data: { islem: "vitrin-sifirla", nesne: b.anahtar, onceki: mevcut?.anahtarlar ?? null, yeni: null, kullaniciAdi: b.k.adSoyad } });
  revalidatePath("/kokpit/dava-dosyalari", "layout");
  return { ok: true, onceki: oku(mevcut?.anahtarlar) };
}

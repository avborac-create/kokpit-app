"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";

// Dosya Kapağı panellerinin yerleşimi: büro standardını yalnız yönetici belirler; herkes kendi dizilişini
// kaydedebilir ya da silebilir. Vitrin tercihiyle aynı tabloda "KAPAK:" kapsamıyla durur. Dosya verisine dokunmaz.
type Sonuc = { ok: true; onceki: string[] | null } | { ok: false; hata: string };
type Kapsam = "standart" | "kisisel";

async function kapsamBul(kapsam: Kapsam) {
  const k = await mevcutKullanici();
  if (!k) return { ok: false, hata: "Oturum bulunamadı." } as const;
  if (kapsam === "standart" && k.rol !== "YONETICI") return { ok: false, hata: "Büro standardını yalnız yönetici belirler." } as const;
  return { ok: true, k, anahtar: kapsam === "standart" ? "KAPAK:STANDART" : `KAPAK:K:${k.kullaniciId}` } as const;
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

export async function kapakYerlesimiGetir(): Promise<{ dizi: string[] | null; kaynak: "kisisel" | "standart" | "fabrika" }> {
  const k = await mevcutKullanici();
  const kayitlar = await prisma.vitrinTercihi.findMany({
    where: { kapsam: { in: ["KAPAK:STANDART", `KAPAK:K:${k?.kullaniciId ?? ""}`] } },
    select: { kapsam: true, anahtarlar: true },
  });
  const kisisel = oku(kayitlar.find((x) => x.kapsam !== "KAPAK:STANDART")?.anahtarlar);
  if (kisisel) return { dizi: kisisel, kaynak: "kisisel" };
  const standart = oku(kayitlar.find((x) => x.kapsam === "KAPAK:STANDART")?.anahtarlar);
  return standart ? { dizi: standart, kaynak: "standart" } : { dizi: null, kaynak: "fabrika" };
}

async function iz(islem: string, nesne: string, onceki: string | null, yeni: string | null, kullaniciAdi: string) {
  await prisma.genelDuzenIzi.create({ data: { islem, nesne, onceki, yeni, kullaniciAdi } });
  revalidatePath("/kokpit/dava-dosyalari", "layout");
}

export async function kapakYerlesimiKaydet(kapsam: Kapsam, dizi: string[]): Promise<Sonuc> {
  const b = await kapsamBul(kapsam);
  if (!b.ok) return { ok: false, hata: b.hata };
  const temiz = JSON.stringify(dizi.filter((a) => typeof a === "string" && a.length > 0 && a.length < 60).slice(0, 40));
  const mevcut = await prisma.vitrinTercihi.findUnique({ where: { kapsam: b.anahtar }, select: { anahtarlar: true } });
  await prisma.vitrinTercihi.upsert({
    where: { kapsam: b.anahtar },
    create: { kapsam: b.anahtar, anahtarlar: temiz, guncelleyen: b.k.adSoyad },
    update: { anahtarlar: temiz, guncelleyen: b.k.adSoyad },
  });
  await iz("kapak-yerlesimi-kaydet", b.anahtar, mevcut?.anahtarlar ?? null, temiz, b.k.adSoyad);
  return { ok: true, onceki: oku(mevcut?.anahtarlar) };
}

export async function kapakYerlesimiSifirla(kapsam: Kapsam): Promise<Sonuc> {
  const b = await kapsamBul(kapsam);
  if (!b.ok) return { ok: false, hata: b.hata };
  const mevcut = await prisma.vitrinTercihi.findUnique({ where: { kapsam: b.anahtar }, select: { anahtarlar: true } });
  if (mevcut) await prisma.vitrinTercihi.delete({ where: { kapsam: b.anahtar } });
  await iz("kapak-yerlesimi-sifirla", b.anahtar, mevcut?.anahtarlar ?? null, null, b.k.adSoyad);
  return { ok: true, onceki: oku(mevcut?.anahtarlar) };
}

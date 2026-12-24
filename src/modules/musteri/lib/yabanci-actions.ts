"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { YABANCI_BOLUMLER, YABANCI_ANAHTARLAR, tarihCoz, type YabanciDegerler } from "./yabanci-alanlar";

const gunYaz = () => new Intl.DateTimeFormat("tr-TR", { timeZone: "Europe/Istanbul", dateStyle: "short", timeStyle: "short" }).format(new Date());

function degerleriAl(k: Record<string, string | null> | null): YabanciDegerler {
  return Object.fromEntries(YABANCI_ANAHTARLAR.map((a) => [a, k?.[a] ?? ""])) as YabanciDegerler;
}

// Bir bolumun alanlarini yazar. Bos birakilan alan silinir; once onceki degerler saklanir (geri al icin).
export async function yabanciBilgiKaydet(musteriId: string, degerler: Partial<YabanciDegerler>): Promise<{ hata?: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return { hata: "Bu işlem için yetkiniz yok." };
  const tipKodu = (await prisma.musteri.findUnique({ where: { id: musteriId }, select: { tip: { select: { kod: true } } } }))?.tip.kod;
  if (!tipKodu) return { hata: "Müvekkil bulunamadı." };
  if (tipKodu !== "yabanci") return { hata: "Bu künye yalnız “Yabancı” türündeki müvekkiller içindir." };

  const veri: Record<string, string | null> = {};
  for (const bolum of YABANCI_BOLUMLER) {
    for (const alan of bolum.alanlar) {
      const ham = degerler[alan.anahtar];
      if (ham === undefined) continue;
      const d = ham.trim();
      if (alan.tarih && d && !tarihCoz(d)) return { hata: `${alan.etiket}: gg.aa.yyyy biçiminde yazın (örn. 15.01.2028).` };
      veri[alan.anahtar] = d || null;
    }
  }
  const mevcut = await prisma.musteriYabanciBilgi.findUnique({ where: { musteriId } });
  const onceki = JSON.stringify(degerleriAl(mevcut as Record<string, string | null> | null));
  const iz = `${kullanici.adSoyad} · ${gunYaz()}`;
  await prisma.musteriYabanciBilgi.upsert({
    where: { musteriId },
    create: { musteriId, ...veri, guncelleyen: iz },
    update: { ...veri, onceki, guncelleyen: iz },
  });
  revalidatePath(`/kokpit/musteriler/${musteriId}`);
  return {};
}

// Son kaydi geri alir (bir adim).
export async function yabanciBilgiGeriAl(musteriId: string): Promise<{ hata?: string }> {
  const kullanici = await mevcutKullanici();
  if (!kullanici) return { hata: "Bu işlem için yetkiniz yok." };
  const mevcut = await prisma.musteriYabanciBilgi.findUnique({ where: { musteriId }, select: { onceki: true } });
  if (!mevcut?.onceki) return { hata: "Geri alınacak bir değişiklik yok." };
  const eski = JSON.parse(mevcut.onceki) as YabanciDegerler;
  const veri = Object.fromEntries(YABANCI_ANAHTARLAR.map((a) => [a, eski[a] || null]));
  await prisma.musteriYabanciBilgi.update({ where: { musteriId }, data: { ...veri, onceki: null, guncelleyen: `${kullanici.adSoyad} · ${gunYaz()} (geri alındı)` } });
  revalidatePath(`/kokpit/musteriler/${musteriId}`);
  return {};
}

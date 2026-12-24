"use server";

import { zorunluGorevleriniEsitle, zorunluIlerlemeHatasi } from "@/modules/dava-dosyasi/lib/genel-zorunlu";
import { revalidatePath } from "next/cache";
import { prisma } from "@/core/db/prisma";
import { dosyaDurumuGunluge } from "@/core/gunluk/islem-gunlugu";

// Dosyanin iki ayri durumu:
//  - Durum Kodu (dis durum): dava_dosyasi_durumu listesi (Acik / Kapali ...): dosyayi takip ediyor muyuz?
//  - Asama (ic durum): dosya_durum_kodu listesi (Hazirlaniyor, Derdest, Karara Cikmis ...): yargilama nerede?
// Ikisi de listeden yerinde degistirilir; her degisiklik gunluge yazilir ve ust cubuktan geri alinir.
// Kapali -> Acik'a donunce Asama silinmez; dosya kaldigi yerden devam eder.

const KAPALI_KODU = "kapali";

function yenile(id: string) {
  revalidatePath("/kokpit/cmk-dosyalari");
  revalidatePath("/kokpit/dava-dosyalari");
  revalidatePath(`/kokpit/dava-dosyalari/${id}`);
}

export async function dosyaDurumKoduDegistir(id: string, durumId: string): Promise<{ hata?: string }> {
  const [mevcut, yeni] = await Promise.all([
    prisma.davaDosyasi.findUnique({ where: { id }, select: { dosyaNo: true, durumId: true, durumKoduId: true, kapanisTarihi: true, durum: { select: { etiket: true } } } }),
    prisma.secenekDegeri.findFirst({ where: { id: durumId, liste: { anahtar: "dava_dosyasi_durumu" } }, select: { id: true, kod: true, etiket: true } }),
  ]);
  if (!mevcut) return { hata: "Dosya bulunamadı." };
  if (!yeni) return { hata: "Geçerli bir durum kodu seçin." };
  if (mevcut.durumId === yeni.id) return {};
  const kapanisTarihi = yeni.kod === KAPALI_KODU ? (mevcut.kapanisTarihi ?? new Date()) : null;
  await prisma.davaDosyasi.update({ where: { id }, data: { durumId: yeni.id, kapanisTarihi, surum: { increment: 1 } } });
  await dosyaDurumuGunluge(
    `Durum kodu: ${mevcut.dosyaNo ?? "dosya"}: ${mevcut.durum.etiket} → ${yeni.etiket}`,
    id,
    { durumId: mevcut.durumId, durumKoduId: mevcut.durumKoduId, kapanisTarihi: mevcut.kapanisTarihi?.toISOString() ?? null },
    { durumId: yeni.id, durumKoduId: mevcut.durumKoduId, kapanisTarihi: kapanisTarihi?.toISOString() ?? null },
  );
  yenile(id);
  return {};
}

// asamaId bos ("") ise asama kaldirilir.
export async function dosyaAsamaDegistir(id: string, asamaId: string): Promise<{ hata?: string }> {
  const [mevcut, yeni] = await Promise.all([
    prisma.davaDosyasi.findUnique({ where: { id }, select: { dosyaNo: true, durumId: true, durumKoduId: true, kapanisTarihi: true, durumKodu: { select: { etiket: true } } } }),
    asamaId ? prisma.secenekDegeri.findFirst({ where: { id: asamaId, liste: { anahtar: "dosya_durum_kodu" } }, select: { id: true, kod: true, etiket: true } }) : Promise.resolve(null),
  ]);
  if (!mevcut) return { hata: "Dosya bulunamadı." };
  if (asamaId && !yeni) return { hata: "Geçerli bir aşama seçin." };
  if (yeni?.kod.startsWith("yeni_esas")) return { hata: "Yeni Esas, dosya kartındaki durum çizgisinden başlatılır." };
  if ((mevcut.durumKoduId ?? "") === (yeni?.id ?? "")) return {};
  if (yeni) {
    const engel = await zorunluIlerlemeHatasi(id);
    if (engel) return { hata: engel };
    await zorunluGorevleriniEsitle(id, true);
  }
  await prisma.davaDosyasi.update({ where: { id }, data: { durumKoduId: yeni?.id ?? null, surum: { increment: 1 } } });
  const kapanis = mevcut.kapanisTarihi?.toISOString() ?? null;
  await dosyaDurumuGunluge(
    `Aşama: ${mevcut.dosyaNo ?? "dosya"}: ${mevcut.durumKodu?.etiket ?? "—"} → ${yeni?.etiket ?? "—"}`,
    id,
    { durumId: mevcut.durumId, durumKoduId: mevcut.durumKoduId, kapanisTarihi: kapanis },
    { durumId: mevcut.durumId, durumKoduId: yeni?.id ?? null, kapanisTarihi: kapanis },
  );
  yenile(id);
  return {};
}

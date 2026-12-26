import { prisma } from "@/core/db/prisma";
import { SATIR_PANEL_ONEKI } from "./satir-kutusu";
import { dosyaEtiketiYaz } from "@/modules/dava-dosyasi/lib/cari-sistem";

// Genel ekranı yapboz alanlarının zorunluluğu (sunucu tarafı).
// - ENGELLER: boşsa dosya bir sonraki aşamaya geçirilemez (hata mesajı alan adlarını söyler).
// - GOREV: boşsa geçiş engellenmez; eksik bilgi için görev panosuna görev açılır, alan dolunca görev kendiliğinden kapanır.
// Görev kaynağı: "genelzorunlu:<alanId>:<dosyaId>". Kullanıcı görevi elle kapatırsa aynı alan için yeniden açılmaz.
export const ZORUNLU_GOREV_ONEKI = "genelzorunlu:";

type Eksik = { alanId: string; ad: string; panelAd: string; zorunluluk: "ENGELLER" | "GOREV" };

async function zorunluAlanlar(dosyaId: string): Promise<(Eksik & { dolu: boolean })[]> {
  const dosya = await prisma.davaDosyasi.findUnique({ where: { id: dosyaId }, select: { tur: { select: { kod: true } } } });
  if (!dosya) return [];
  const paneller = await prisma.genelPanelTanimi.findMany({
    where: { gizli: false, OR: [{ dosyaTuruKodu: null }, { dosyaTuruKodu: dosya.tur?.kod ?? "__yok__" }] },
    include: {
      alanlar: {
        where: { gizli: false, zorunluluk: { not: "ISTEGE_BAGLI" } },
        include: { degerler: { where: { dosyaId }, select: { deger: true } } },
      },
    },
  });
  return paneller.flatMap((p) =>
    p.alanlar.map((a) => ({
      alanId: a.id,
      ad: a.ad,
      panelAd: p.ad.startsWith(SATIR_PANEL_ONEKI) ? "Dosya Kapağı satırı" : p.ad,
      zorunluluk: a.zorunluluk as "ENGELLER" | "GOREV",
      dolu: Boolean(a.degerler[0]?.deger?.trim()),
    })),
  );
}

// Aşama değiştirilmeden önce çağrılır: engelleyen boş alan varsa kullanıcıya gösterilecek mesajı döndürür.
export async function zorunluIlerlemeHatasi(dosyaId: string): Promise<string | null> {
  const eksik = (await zorunluAlanlar(dosyaId)).filter((a) => a.zorunluluk === "ENGELLER" && !a.dolu);
  if (eksik.length === 0) return null;
  return `Aşama değişmeden önce Dosya Kapağı ekranında şu alanlar doldurulmalı: ${eksik.map((e) => `${e.ad} (${e.panelAd})`).join(", ")}.`;
}

// olustur=true (aşama geçişi denemesi): boş GOREV alanları için görev açar. Her durumda: dolmuş alanların açık görevini kapatır.
export async function zorunluGorevleriniEsitle(dosyaId: string, olustur: boolean): Promise<void> {
  const alanlar = await zorunluAlanlar(dosyaId);
  const gorevAlanlari = alanlar.filter((a) => a.zorunluluk === "GOREV");
  if (gorevAlanlari.length === 0) return;
  const dosya = await prisma.davaDosyasi.findUnique({
    where: { id: dosyaId },
    select: { kayitNo: true, altSiraNo: true, buroNo: true, dosyaNo: true, sorumluAvukatId: true, anaDosya: { select: { kayitNo: true } } },
  });
  if (!dosya) return;
  const etiket = dosyaEtiketiYaz(dosya);
  for (const a of gorevAlanlari) {
    const kaynak = `${ZORUNLU_GOREV_ONEKI}${a.alanId}:${dosyaId}`;
    const mevcut = await prisma.is.findFirst({ where: { kaynak }, select: { id: true, durum: true } });
    if (a.dolu) {
      if (mevcut && mevcut.durum !== "TAMAMLANDI")
        await prisma.is.update({ where: { id: mevcut.id }, data: { durum: "TAMAMLANDI", tamamlanmaTarihi: new Date(), guncellemeTarihi: new Date() } });
    } else if (olustur && !mevcut) {
      await prisma.is.create({
        data: {
          baslik: `Eksik bilgi: ${a.ad} — ${etiket}`,
          aciklama: `${etiket} dosyasında “${a.ad}” (${a.panelAd}) alanı boş. Bilgi gelince dosya kartında Dosya Kapağı ekranından girin; görev kendiliğinden kapanır.\nDosya: /kokpit/dava-dosyalari/${dosyaId}`,
          tur: "PARCA",
          kaynak,
          dosyaId,
          sorumluId: dosya.sorumluAvukatId ?? null,
          olusturanId: dosya.sorumluAvukatId ?? null,
        },
      });
    }
  }
}

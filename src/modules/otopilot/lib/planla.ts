import { prisma } from "@/core/db/prisma";
import { trBuyuk } from "./ayristir";
import type { DosyaPlani, OtopilotDosya, PlanKalemi } from "./tipler";

// İstanbul takvim günü (aynı masrafı gün bazında eşleştirmek için)
function istanbulGunu(iso: string): string {
  return new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
}

export function sirketMi(ad: string): boolean {
  return /\b(LİMİTED|LIMITED|LTD|ŞİRKETİ|ŞTİ|A\.?Ş\.?|ANONİM|KOOPERATİF|DERNEĞİ|VAKFI|HOLDİNG|SANAYİ|TİCARET)\b/i.test(ad) || /\bLTD\b|\bA\.Ş\b/i.test(ad);
}

// Dosyaları Kokpit'teki mevcut kayıtlarla karşılaştırır (hiçbir şey yazmaz).
export async function planOlustur(dosyalar: OtopilotDosya[]): Promise<DosyaPlani[]> {
  const musteriler = await prisma.musteri.findMany({ select: { id: true, adSoyadUnvan: true } });
  const musteriHaritasi = new Map<string, string[]>();
  for (const m of musteriler) {
    const k = trBuyuk(m.adSoyadUnvan);
    musteriHaritasi.set(k, [...(musteriHaritasi.get(k) ?? []), m.id]);
  }

  const planlar: DosyaPlani[] = [];
  for (const dosya of dosyalar) {
    const uyarilar: string[] = [];
    if (!dosya.davaMi) {
      planlar.push({
        dosya,
        karar: "DAVA_DEGIL",
        muvekkil: null,
        karsiTaraf: null,
        kalemler: dosya.kalemler.map((k) => ({ ...k, durum: "YENI" as const })),
        uyarilar: ["Dava değil (icra/diğer). Otopilot bu dosyayı işlemez."],
      });
      continue;
    }

    const mevcut = await prisma.davaDosyasi.findFirst({
      where: { birimAdi: dosya.birim, OR: [{ dosyaNo: dosya.dosyaNo }, { dosyaNo: `${dosya.dosyaNo} Esas` }] },
      select: {
        id: true,
        muvekkiller: { select: { musteri: { select: { id: true, adSoyadUnvan: true } } } },
        masraflar: { select: { tutar: true, tarih: true } },
      },
    });

    let muvekkil: DosyaPlani["muvekkil"] = null;
    let karar: DosyaPlani["karar"] = mevcut ? "MEVCUT" : "YENI";
    if (mevcut) {
      const m = mevcut.muvekkiller[0]?.musteri;
      muvekkil = m ? { ad: m.adSoyadUnvan, durum: "MEVCUT", musteriId: m.id } : null;
      uyarilar.push("Bu dava Kokpit'te zaten kayıtlı; yeni kart açılmayacak.");
    } else if (dosya.davaci.length !== 1) {
      karar = "EKSIK";
      uyarilar.push(dosya.davaci.length === 0 ? "Davacı okunamadı." : "Birden çok davacı var; müvekkili siz seçin.");
    } else {
      const ad = dosya.davaci[0];
      const idler = musteriHaritasi.get(trBuyuk(ad)) ?? [];
      if (idler.length === 1) muvekkil = { ad, durum: "MEVCUT", musteriId: idler[0] };
      else if (idler.length > 1) {
        muvekkil = { ad, durum: "SECILMELI" };
        karar = "EKSIK";
        uyarilar.push("Aynı adda birden çok müvekkil var; görev olarak açılır, elle bağlayın.");
      } else muvekkil = { ad, durum: "YENI" };
    }

    const kalemler: PlanKalemi[] = dosya.kalemler.map((k) => {
      const var_ = mevcut?.masraflar.some((x) => Number(x.tutar) === k.tutar && istanbulGunu(x.tarih.toISOString()) === istanbulGunu(k.tarih));
      return { ...k, durum: var_ ? ("ZATEN_ISLENMIS" as const) : ("YENI" as const) };
    });
    const islenmis = kalemler.filter((k) => k.durum === "ZATEN_ISLENMIS").length;
    if (islenmis > 0) uyarilar.push(`${islenmis} kalem zaten işlenmiş; tekrar yazılmayacak.`);

    planlar.push({
      dosya,
      karar,
      mevcutDosyaId: mevcut?.id,
      muvekkil,
      karsiTaraf: dosya.davali[0] ?? null,
      kalemler,
      uyarilar,
    });
  }
  return planlar;
}

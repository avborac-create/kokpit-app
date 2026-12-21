import { prisma } from "@/core/db/prisma";
import type { ReceteVerisi } from "./recete-paneli";

const trTarih = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });

export async function receteleriGetir(filtre: { dosyaId?: string; sablonMu?: boolean; arsivde?: boolean; dosyasiz?: boolean }): Promise<(ReceteVerisi & { dosyaId: string | null; dosyaAd: string })[]> {
  const liste = await prisma.recete.findMany({
    where: { arsivde: filtre.arsivde ?? false, ...(filtre.sablonMu !== undefined ? { sablonMu: filtre.sablonMu } : {}), ...(filtre.dosyaId ? { dosyaId: filtre.dosyaId } : {}), ...(filtre.dosyasiz ? { dosyaId: null } : {}) },
    orderBy: { guncellemeTarihi: "desc" },
    include: { maddeler: { orderBy: { sira: "asc" } }, dosya: { select: { kayitNo: true, dosyaNo: true } } },
  });
  return liste.map((r) => ({
    id: r.id,
    ad: r.ad,
    sablonMu: r.sablonMu,
    arsivde: r.arsivde,
    dosyaId: r.dosyaId,
    dosyaAd: r.dosya ? `KP-${String(r.dosya.kayitNo).padStart(4, "0")}${r.dosya.dosyaNo ? ` · ${r.dosya.dosyaNo}` : ""}` : "",
    maddeler: r.maddeler.map((m) => ({
      id: m.id, ustId: m.ustId, metin: m.metin, tamam: m.tamam, uygulanmaz: m.uygulanmaz, not: m.not ?? "",
      iz: m.isaretleyenAd && m.isaretTarihi ? `${m.isaretleyenAd} · ${trTarih.format(m.isaretTarihi)}` : "",
    })),
  }));
}

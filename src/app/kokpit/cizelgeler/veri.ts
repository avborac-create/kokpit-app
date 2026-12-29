import { prisma } from "@/core/db/prisma";
import { satirlariOku, type CizelgeVerisi } from "./ortak";

const trTarih = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });

export async function cizelgeleriGetir(filtre: { arsivde?: boolean; id?: string }): Promise<CizelgeVerisi[]> {
  const liste = await prisma.cizelge.findMany({
    where: filtre.id ? { id: filtre.id } : { arsivde: filtre.arsivde ?? false },
    orderBy: [{ guncellemeTarihi: "desc" }],
    include: { hucreler: true },
  });
  return liste.map((c) => ({
    id: c.id,
    ad: c.ad,
    baslangic: c.baslangic.toISOString().slice(0, 10),
    gunSayisi: c.gunSayisi,
    arsivde: c.arsivde,
    satirlar: satirlariOku(c.satirlar),
    hucreler: c.hucreler.map((h) => ({
      satirId: h.satirId,
      gun: h.gun,
      deger: h.deger,
      iz: h.isaretleyenAd ? `${h.isaretleyenAd} · ${trTarih.format(h.isaretTarihi)}` : "",
    })),
  }));
}

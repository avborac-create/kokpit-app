import { prisma } from "@/core/db/prisma";
import type { SmmKalem, SmmOranlar, SmmSonuc } from "./hesap";

export type KayitliSmm = {
  id: string; ad: string; dosyaId: string | null; dosyaAd: string; oranlar: SmmOranlar; kalemler: SmmKalem[]; sonuc: SmmSonuc;
  not: string; arsivde: boolean; iz: string;
};

const trTarih = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });

export async function smmHesaplariniGetir(f: { dosyaId?: string; arsivde?: boolean }): Promise<KayitliSmm[]> {
  const liste = await prisma.smmHesabi.findMany({
    where: { arsivde: f.arsivde ?? false, ...(f.dosyaId ? { dosyaId: f.dosyaId } : {}) },
    orderBy: { guncellemeTarihi: "desc" },
    include: { dosya: { select: { kayitNo: true, dosyaNo: true } } },
  });
  return liste.map((r) => ({
    id: r.id,
    ad: r.ad,
    dosyaId: r.dosyaId,
    dosyaAd: r.dosya ? `KP-${String(r.dosya.kayitNo).padStart(4, "0")}${r.dosya.dosyaNo ? ` · ${r.dosya.dosyaNo}` : ""}` : "",
    oranlar: r.oranlar as SmmOranlar,
    kalemler: r.kalemler as SmmKalem[],
    sonuc: r.sonuc as SmmSonuc,
    not: r.not ?? "",
    arsivde: r.arsivde,
    iz: `${r.guncelleyenAd ?? r.olusturanAd ?? "—"} · ${trTarih.format(r.guncellemeTarihi)}`,
  }));
}

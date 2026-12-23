import { prisma } from "@/core/db/prisma";

// "Öneri Yolla" ile gelen her öneri, Geliştirmeler panosunda (Talep) kart olarak da görünür.
// Öneri kaydı olduğu gibi kalır; kart ayrı bir kopyadır. Öneri No, açıklamanın sonunda yazılıdır
// (aynı öneri iki kez kartlanmasın diye de bununla kontrol edilir).
export const ONERI_ISARETI = "Öneri No: ";

export function oneriBasligi(metin: string): string {
  const ilkSatir = metin.split("\n")[0].trim().replace(/\s+/g, " ");
  return ilkSatir.length > 80 ? `${ilkSatir.slice(0, 77)}…` : ilkSatir;
}

export async function oneriyiPanoyaDusur(o: { id: string; metin: string; sayfaYolu: string; gonderen: string; gonderenId?: string | null }) {
  const var_ = await prisma.gelistirme.findFirst({ where: { aciklama: { contains: `${ONERI_ISARETI}${o.id}` } }, select: { id: true } });
  if (var_) return var_.id;
  const kart = await prisma.gelistirme.create({
    data: {
      baslik: oneriBasligi(o.metin) || "Öneri",
      aciklama: `${o.metin.slice(0, 1800)}\n\nGönderen: ${o.gonderen} · Sayfa: ${o.sayfaYolu}\n${ONERI_ISARETI}${o.id}`,
      modul: "Öneri Yolla",
      olusturanId: o.gonderenId ?? null,
      gecmis: [{ t: new Date().toISOString(), kim: o.gonderen, ozet: "Öneri Yolla ile geldi (Talep olarak eklendi)" }],
    },
    select: { id: true },
  });
  return kart.id;
}

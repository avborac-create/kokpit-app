import { prisma } from "@/core/db/prisma";

// Formdaki "Kim istiyor" listesi ve "Kimden istendi" önerileri (müvekkilin irtibat kişileri).
export async function formSecenekleri(musteriId: string) {
  const [kullanicilar, irtibat] = await Promise.all([
    prisma.kullanici.findMany({ where: { aktifMi: true }, select: { id: true, adSoyad: true }, orderBy: { adSoyad: "asc" } }),
    prisma.irtibatKisisi.findMany({ where: { musteriId }, select: { adSoyad: true }, orderBy: { adSoyad: "asc" } }),
  ]);
  return { kullanicilar: kullanicilar.map((k) => ({ id: k.id, ad: k.adSoyad })), irtibatlar: irtibat.map((i) => i.adSoyad) };
}

import { prisma } from "@/core/db/prisma";

export async function catiSecenekleri() {
  return prisma.catiKavram.findMany({ where: { kaldirmaTarihi: null }, select: { id: true, ad: true }, orderBy: { ad: "asc" } });
}

// Catinin uyeleri + uyelere "Bagli Kayitlar" ile baglanmis sirketler.
export async function catiKimlikleri(catiId: string): Promise<string[]> {
  const uyeler = await prisma.catiKavramUyesi.findMany({
    where: { catiId, kaldirmaTarihi: null, cati: { kaldirmaTarihi: null } },
    select: { musteriId: true },
  });
  const ids = uyeler.map((u) => u.musteriId);
  if (ids.length === 0) return [];
  const bagli = await prisma.musteri.findMany({ where: { bagliKisiId: { in: ids } }, select: { id: true } });
  return [...new Set([...ids, ...bagli.map((b) => b.id)])];
}

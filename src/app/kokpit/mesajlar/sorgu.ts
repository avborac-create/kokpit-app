import { prisma } from "@/core/db/prisma";

// Kenar cubugu rozeti: bana yazilmis, okunmamis (ve geri cekilmemis) mesaj sayisi.
export async function okunmamisMesajSayisi(kullaniciId: string): Promise<number> {
  return prisma.direktMesaj.count({ where: { aliciId: kullaniciId, okunduTarihi: null, geriCekildi: null } });
}

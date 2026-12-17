import { prisma } from "@/core/db/prisma";

export type NotVerisi = {
  id: string;
  ustNotId: string | null;
  metin: string;
  sira: number;
  yazan: string;
  yazilma: string; // ISO
  duzelten: string | null; // son düzelten (yoksa null)
  duzeltme: string | null; // ISO
  duzeltmeSayisi: number;
  arsivde: boolean;
};
export type BolumVerisi = {
  id: string;
  ad: string;
  sira: number;
  ozel: boolean; // yalnız oluşturan görür
  benimMi: boolean; // özel bölümün sahibi (özelliği değiştirebilir)
  arsivde: boolean;
  notlar: NotVerisi[];
};

// "Avukata özel" bölümler yalnız sahibine gelir; başkasının özel bölümü sorguya bile girmez.
export const bolumGorunur = (kullaniciId: string) => ({ OR: [{ ozelKullaniciId: null }, { ozelKullaniciId: kullaniciId }] });

export async function notBolumleriGetir(dosyaId: string, kullaniciId: string): Promise<BolumVerisi[]> {
  const bolumler = await prisma.dosyaNotBolumu.findMany({
    where: { davaDosyasiId: dosyaId, ...bolumGorunur(kullaniciId) },
    orderBy: [{ sira: "asc" }, { createdAt: "asc" }],
    include: {
      notlar: {
        orderBy: [{ sira: "asc" }, { createdAt: "asc" }],
        include: { _count: { select: { surumler: true } } },
      },
    },
  });
  const kimIdleri = new Set<string>();
  for (const b of bolumler) for (const n of b.notlar) {
    if (n.olusturanId) kimIdleri.add(n.olusturanId);
    if (n.guncelleyenId) kimIdleri.add(n.guncelleyenId);
  }
  const adlar = new Map(
    (await prisma.kullanici.findMany({ where: { id: { in: [...kimIdleri] } }, select: { id: true, adSoyad: true } })).map((k) => [k.id, k.adSoyad]),
  );
  const ad = (id: string | null) => (id ? (adlar.get(id) ?? "Bilinmeyen kullanıcı") : "—");
  return bolumler.map((b) => ({
    id: b.id,
    ad: b.ad,
    sira: b.sira,
    ozel: b.ozelKullaniciId !== null,
    benimMi: b.ozelKullaniciId === kullaniciId || (b.ozelKullaniciId === null && b.olusturanId === kullaniciId),
    arsivde: b.arsivTarihi !== null,
    notlar: b.notlar.map((n) => ({
      id: n.id,
      ustNotId: n.ustNotId,
      metin: n.metin,
      sira: n.sira,
      yazan: ad(n.olusturanId),
      yazilma: n.createdAt.toISOString(),
      duzelten: n._count.surumler > 0 ? ad(n.guncelleyenId) : null,
      duzeltme: n._count.surumler > 0 ? n.updatedAt.toISOString() : null,
      duzeltmeSayisi: n._count.surumler,
      arsivde: n.arsivTarihi !== null,
    })),
  }));
}

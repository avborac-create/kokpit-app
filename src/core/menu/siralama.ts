import { prisma } from "@/core/db/prisma";

// Sol menunun kisiye ozel siralanabilen ust duzey bloklari (Ana Sayfa hep ilk, sabit).
// Varsayilan sira, kenar-cubugu.tsx'teki bloklarin tanim sirasidir.
export const MENU_BLOKLARI: { anahtar: string; ad: string }[] = [
  { anahtar: "hizli-veri-girisi", ad: "Hızlı Veri Girişi" },
  { anahtar: "buro-takvimi", ad: "Büro Takvimi" },
  { anahtar: "isler", ad: "Görevler" },
  { anahtar: "musteriler", ad: "Müvekkiller" },
  { anahtar: "dosyalar", ad: "Dosyalar ve Çanta" },
  { anahtar: "ekip", ad: "Ekip / Personel" },
  { anahtar: "finans", ad: "Finans" },
];

// Kayitli sirayi okur; bozuk/eski veriyi yok sayar (menu hicbir zaman bozulmaz).
export function menuSirasiniCoz(ham: string | null | undefined): string[] {
  if (!ham) return [];
  try {
    const d: unknown = JSON.parse(ham);
    if (!Array.isArray(d)) return [];
    const gecerli = new Set(MENU_BLOKLARI.map((b) => b.anahtar));
    return d.filter((x): x is string => typeof x === "string" && gecerli.has(x));
  } catch {
    return [];
  }
}

export async function kullaniciMenuSirasi(kullaniciId: string | undefined): Promise<string[]> {
  if (!kullaniciId) return [];
  const k = await prisma.kullanici.findUnique({ where: { id: kullaniciId }, select: { menuSirasi: true } });
  return menuSirasiniCoz(k?.menuSirasi);
}

// Kayitli sira + sonradan eklenen bloklar (varsayilan yerlerinde sona) = ekranda gosterilecek tam sira.
export function tamSira(kayitli: string[]): string[] {
  const hepsi = MENU_BLOKLARI.map((b) => b.anahtar);
  return [...kayitli.filter((a) => hepsi.includes(a)), ...hepsi.filter((a) => !kayitli.includes(a))];
}

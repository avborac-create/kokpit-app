import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { DurusmaListesi } from "@/modules/durusma-listesi/components/durusma-listesi";
import { durusmaSatirlari } from "@/modules/durusma-listesi/lib/veri";
import { aralik, DILEKCE_GEREKSIZ, DILEKCE_TURLERI, gunEkle, gunGecerliMi, istanbulBugun } from "@/modules/durusma-listesi/lib/ortak";

export const metadata = { title: "Duruşma Listeleri" };

const dugme = "rounded-full border border-white/15 px-3 py-1 text-sm text-white/70 hover:bg-white/10 hover:text-white";
const aktif = "rounded-full border border-transparent bg-[var(--accent)] px-3 py-1 text-sm text-white";

export default async function DurusmaListesiSayfasi({ searchParams }: { searchParams: Promise<{ gun?: string; g?: string; benim?: string }> }) {
  const kullanici = await mevcutKullanici();
  if (!kullanici) redirect("/giris");
  const s = await searchParams;
  const gorunum = s.g === "gun" ? "gun" : "hafta";
  const gun = gunGecerliMi(s.gun) ? s.gun : istanbulBugun();
  const benim = s.benim === "1";
  const [ilk, son] = aralik(gun, gorunum);

  const [tumSatirlar, kisiler, turKayitlari] = await Promise.all([
    durusmaSatirlari(ilk, son),
    prisma.kullanici.findMany({ where: { aktifMi: true }, orderBy: { adSoyad: "asc" }, select: { id: true, adSoyad: true } }),
    prisma.durusmaHazirligi.findMany({ where: { dilekce: { not: null } }, distinct: ["dilekce"], select: { dilekce: true }, take: 50 }),
  ]);
  const satirlar = benim
    ? tumSatirlar.filter((x) => x.sorumluId === kullanici.kullaniciId || x.katilanId === kullanici.kullaniciId)
    : tumSatirlar;
  const ekTurler = turKayitlari.map((t) => t.dilekce!).filter((t) => t !== DILEKCE_GEREKSIZ && !DILEKCE_TURLERI.includes(t));

  // Haftada hafta ici gunler hep gorunur; hafta sonu yalniz durusma varsa.
  const gunler =
    gorunum === "gun"
      ? [ilk]
      : Array.from({ length: 7 }, (_, i) => gunEkle(ilk, i)).filter((g, i) => i < 5 || satirlar.some((x) => x.gun === g));

  const yol = (p: { gun?: string; g?: string; benim?: boolean }) => {
    const q = new URLSearchParams({ gun: p.gun ?? gun, g: p.g ?? gorunum });
    if (p.benim ?? benim) q.set("benim", "1");
    return `/kokpit/durusma-listesi?${q}`;
  };
  const adim = gorunum === "gun" ? 1 : 7;

  return (
    <div className="pt-3">
      <h1 className="mb-3 text-2xl font-semibold tracking-tight text-white">Duruşma Listeleri</h1>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Link href={yol({ g: "hafta" })} className={gorunum === "hafta" ? aktif : dugme}>Hafta</Link>
        <Link href={yol({ g: "gun" })} className={gorunum === "gun" ? aktif : dugme}>Gün</Link>
        <Link href={yol({ gun: gunEkle(gun, -adim) })} className={dugme} aria-label="Önceki">‹</Link>
        <Link href={yol({ gun: istanbulBugun() })} className={dugme}>Bugün</Link>
        <Link href={yol({ gun: gunEkle(gun, adim) })} className={dugme} aria-label="Sonraki">›</Link>
        <Link href={yol({ benim: !benim })} className={benim ? aktif : dugme}>Sadece benim</Link>
        <a href={`/api/durusma-listesi?gun=${gun}&g=${gorunum}${benim ? "&benim=1" : ""}`} className={dugme}>⬇ Excel</a>
        <Link href="/kokpit/takvim" className={dugme}>Büro Takvimi</Link>
      </div>
      <DurusmaListesi gunler={gunler} satirlar={satirlar} kisiler={kisiler.map((k) => ({ id: k.id, ad: k.adSoyad }))} ekTurler={ekTurler} />
    </div>
  );
}

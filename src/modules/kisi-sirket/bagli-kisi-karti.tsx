import Link from "next/link";
import { prisma } from "@/core/db/prisma";
import { Girdi, Secim } from "@/core/ui/form";
import { GonderButonu } from "@/core/ui/gonder-butonu";
import { bagliKisiAyarla } from "./actions";

// Kisi ve sirketleri: bu kayit hangi kisiye bagli + ona bagli kayitlar; "Kisi ve sirketleri" suzgecine giden baglanti.
export async function BagliKisiKarti({ musteriId }: { musteriId: string }) {
  const [kayit, bagli, adaylar] = await Promise.all([
    prisma.musteri.findUnique({ where: { id: musteriId }, select: { bagliKisiId: true, bagliSifat: true, bagliKisi: { select: { id: true, adSoyadUnvan: true } } } }),
    prisma.musteri.findMany({ where: { bagliKisiId: musteriId }, select: { id: true, adSoyadUnvan: true, bagliSifat: true }, orderBy: { adSoyadUnvan: "asc" } }),
    prisma.musteri.findMany({ where: { id: { not: musteriId } }, select: { id: true, adSoyadUnvan: true }, orderBy: { adSoyadUnvan: "asc" } }),
  ]);
  return (
    <div className="glass rounded-2xl px-4 py-3 text-sm">
      <h2 className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-white/85">Bağlı Kayıtlar</h2>
      {kayit?.bagliKisi ? (
        <p className="text-white/80">
          Bağlı olduğu kişi: <Link href={`/kokpit/musteriler/${kayit.bagliKisi.id}`} className="font-medium text-white hover:underline">{kayit.bagliKisi.adSoyadUnvan}</Link>
          {kayit.bagliSifat && <span className="ml-2 rounded-md bg-[#4a3a1c] px-2 py-0.5 text-xs text-[#f0c97a]">{kayit.bagliSifat}</span>}
        </p>
      ) : (
        <p className="text-white/50">Bir kişiye bağlı değil.</p>
      )}
      {bagli.length > 0 && (
        <div className="mt-2">
          <p className="text-white/60">Bu kişiye bağlı kayıtlar ({bagli.length}):</p>
          {bagli.map((b) => (
            <p key={b.id}>
              <Link href={`/kokpit/musteriler/${b.id}`} className="text-white hover:underline">{b.adSoyadUnvan}</Link>
              {b.bagliSifat && <span className="ml-2 text-xs text-white/50">· {b.bagliSifat}</span>}
            </p>
          ))}
          <Link href={`/kokpit/dava-dosyalari?musteri=${musteriId}&grup=1`} className="mt-2 inline-block rounded-full border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-white">
            👤 Kişi ve şirketlerinin dosyalarını göster
          </Link>
        </div>
      )}
      <details className="mt-2">
        <summary className="cursor-pointer font-semibold text-[#6db8ff]">Bağlı olduğu kişiyi değiştir</summary>
        <form action={bagliKisiAyarla.bind(null, musteriId)} className="mt-2 grid gap-2 sm:grid-cols-2">
          <Secim name="kisiId" defaultValue={kayit?.bagliKisiId ?? ""}>
            <option value="">— Bağ yok (kaldır) —</option>
            {adaylar.map((a) => <option key={a.id} value={a.id}>{a.adSoyadUnvan}</option>)}
          </Secim>
          <Girdi name="sifat" defaultValue={kayit?.bagliSifat ?? ""} placeholder="Sıfat (ör. şirket yetkilisi, ortak)" />
          <div className="sm:col-span-2"><GonderButonu>Kaydet</GonderButonu></div>
        </form>
      </details>
    </div>
  );
}

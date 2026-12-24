import Link from "next/link";
import { prisma } from "@/core/db/prisma";
import { Girdi, Secim } from "@/core/ui/form";
import { GonderButonu } from "@/core/ui/gonder-butonu";
import { catiAdDegistir, catiDurumDegistir, catiOlustur, catiUyeDurumDegistir, catiUyeEkle } from "@/modules/cati-kavram/actions";

export const dynamic = "force-dynamic";

export default async function CatiKavramSayfasi() {
  const [catilar, adaylar] = await Promise.all([
    prisma.catiKavram.findMany({
      include: { uyeler: { include: { musteri: { select: { id: true, adSoyadUnvan: true } } }, orderBy: { olusturmaTarihi: "asc" } } },
      orderBy: { ad: "asc" },
    }),
    prisma.musteri.findMany({ select: { id: true, adSoyadUnvan: true }, orderBy: { adSoyadUnvan: "asc" } }),
  ]);
  const aktif = catilar.filter((c) => !c.kaldirmaTarihi);
  const kaldirilan = catilar.filter((c) => c.kaldirmaTarihi);

  return (
    <div className="pt-3 text-sm">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight text-white">Çatı Kavram</h1>
        <Link href="/kokpit/dava-dosyalari?temizle=1" className="text-white/60 hover:text-white">← Dosyalar</Link>
      </div>
      <p className="mb-4 text-white/60">Kişi ve şirketleri bir ad altında toplayın; tüm dosyaları tek seferde gelsin.</p>

      <form action={catiOlustur} className="glass mb-4 flex flex-wrap items-center gap-2 rounded-2xl px-4 py-3">
        <Girdi name="ad" required placeholder="Yeni Çatı Kavram adı" className="max-w-sm" />
        <GonderButonu>Oluştur</GonderButonu>
      </form>

      {aktif.length === 0 && <p className="text-white/50">Henüz Çatı Kavram yok.</p>}
      {aktif.map((c) => {
        const uyeler = c.uyeler.filter((u) => !u.kaldirmaTarihi);
        const cikarilan = c.uyeler.filter((u) => u.kaldirmaTarihi);
        return (
          <div key={c.id} className="glass mb-3 rounded-2xl px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-base font-semibold text-white">{c.ad}</h2>
              <Link href={`/kokpit/dava-dosyalari?cati=${c.id}`} className="rounded-full border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold text-white">
                Dosyalarını göster
              </Link>
            </div>
            <div className="mt-2">
              {uyeler.length === 0 && <p className="text-white/50">Üye yok.</p>}
              {uyeler.map((u) => (
                <div key={u.id} className="flex items-center gap-2 py-0.5">
                  <Link href={`/kokpit/musteriler/${u.musteri.id}`} className="text-white hover:underline">{u.musteri.adSoyadUnvan}</Link>
                  <form action={catiUyeDurumDegistir.bind(null, u.id, true)} className="ml-auto">
                    <button className="text-xs text-white/50 hover:text-white">Çıkar</button>
                  </form>
                </div>
              ))}
            </div>
            <form action={catiUyeEkle.bind(null, c.id)} className="mt-2 flex flex-wrap items-center gap-2">
              <Secim name="musteriId" required defaultValue="" className="max-w-sm">
                <option value="" disabled>Kişi / şirket seç…</option>
                {adaylar.map((a) => <option key={a.id} value={a.id}>{a.adSoyadUnvan}</option>)}
              </Secim>
              <GonderButonu>Üye ekle</GonderButonu>
              <Link href="/kokpit/musteriler/yeni" className="text-xs text-[#6db8ff]">Listede yok mu? Yeni kayıt aç</Link>
            </form>
            {cikarilan.length > 0 && (
              <details className="mt-2 text-xs text-white/50">
                <summary className="cursor-pointer">Çıkarılanlar ({cikarilan.length})</summary>
                {cikarilan.map((u) => (
                  <form key={u.id} action={catiUyeDurumDegistir.bind(null, u.id, false)} className="flex items-center gap-2 py-0.5">
                    <span>{u.musteri.adSoyadUnvan}</span>
                    <button className="text-[#6db8ff]">Geri al</button>
                  </form>
                ))}
              </details>
            )}
            <details className="mt-2 text-xs text-white/50">
              <summary className="cursor-pointer">Adı değiştir / kaldır</summary>
              <form action={catiAdDegistir.bind(null, c.id)} className="mt-2 flex flex-wrap items-center gap-2">
                <Girdi name="ad" required defaultValue={c.ad} className="max-w-sm" />
                <GonderButonu>Kaydet</GonderButonu>
              </form>
              <form action={catiDurumDegistir.bind(null, c.id, true)} className="mt-2">
                <button className="text-red-300">Bu Çatı Kavramı kaldır (geri alınabilir)</button>
              </form>
            </details>
          </div>
        );
      })}

      {kaldirilan.length > 0 && (
        <details className="mt-3 text-white/50">
          <summary className="cursor-pointer">Kaldırılanlar ({kaldirilan.length})</summary>
          {kaldirilan.map((c) => (
            <form key={c.id} action={catiDurumDegistir.bind(null, c.id, false)} className="flex items-center gap-2 py-1">
              <span>{c.ad}</span>
              <button className="text-[#6db8ff]">Geri al</button>
            </form>
          ))}
        </details>
      )}
    </div>
  );
}

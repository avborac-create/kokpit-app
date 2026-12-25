import { prisma } from "@/core/db/prisma";
import { Girdi, Secim } from "@/core/ui/form";
import { GonderButonu } from "@/core/ui/gonder-butonu";
import { ilgiliKisiEkle, ilgiliKisiGeriAl, ilgiliKisiKaldir } from "./actions";

// Dosyada "ilgili kisi": taraf olmayan ama buro acisindan ilgili (ör. muşteki sirketin yetkilisi).
export async function IlgiliKisilerKarti({ dosyaId }: { dosyaId: string }) {
  const [kayitlar, adaylar] = await Promise.all([
    prisma.dosyaIlgiliKisi.findMany({
      where: { dosyaId },
      include: { musteri: { select: { id: true, adSoyadUnvan: true } } },
      orderBy: { olusturmaTarihi: "asc" },
    }),
    prisma.musteri.findMany({ select: { id: true, adSoyadUnvan: true }, orderBy: { adSoyadUnvan: "asc" } }),
  ]);
  const aktif = kayitlar.filter((k) => !k.kaldirmaTarihi);
  const kaldirilan = kayitlar.filter((k) => k.kaldirmaTarihi);
  return (
    <div className="glass mb-3 rounded-2xl px-4 py-3 text-sm">
      <h2 className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-white/85">İlgili Kişiler</h2>
      {aktif.length === 0 && <p className="text-white/50">Kayıt yok.</p>}
      {aktif.map((k) => (
        <div key={k.id} className="flex flex-wrap items-center gap-2 py-0.5">
          <a href={`/kokpit/musteriler/${k.musteri.id}`} className="font-medium text-white hover:underline">{k.musteri.adSoyadUnvan}</a>
          {k.sifat && <span className="rounded-md bg-[#4a3a1c] px-2 py-0.5 text-xs text-[#f0c97a]">{k.sifat}</span>}
          <form action={ilgiliKisiKaldir.bind(null, dosyaId, k.id)} className="ml-auto">
            <button className="text-xs text-white/50 hover:text-white">Kaldır</button>
          </form>
        </div>
      ))}
      {kaldirilan.length > 0 && (
        <details className="mt-1 text-xs text-white/50">
          <summary className="cursor-pointer">Kaldırılanlar ({kaldirilan.length})</summary>
          {kaldirilan.map((k) => (
            <form key={k.id} action={ilgiliKisiGeriAl.bind(null, dosyaId, k.id)} className="flex items-center gap-2 py-0.5">
              <span>{k.musteri.adSoyadUnvan}{k.sifat ? ` · ${k.sifat}` : ""}</span>
              <button className="text-[#6db8ff]">Geri al</button>
            </form>
          ))}
        </details>
      )}
      <details className="mt-2">
        <summary className="cursor-pointer font-semibold text-[#6db8ff]">+ İlgili kişi ekle</summary>
        <form action={ilgiliKisiEkle.bind(null, dosyaId)} className="mt-2 grid gap-2 sm:grid-cols-2">
          <Secim name="musteriId" defaultValue="">
            <option value="">Kişi / kayıt seç… (ya da aşağıya yaz)</option>
            {adaylar.map((a) => <option key={a.id} value={a.id}>{a.adSoyadUnvan}</option>)}
          </Secim>
          <Girdi name="sifat" placeholder="Sıfat (ör. şirket yetkilisi)" />
          <Girdi name="yeniAd" placeholder="Listede yoksa adını elle yaz (yeni kayıt açılır)" />
          <Secim name="yeniTip" defaultValue="gercek_kisi">
            <option value="gercek_kisi">Gerçek kişi</option>
            <option value="tuzel_kisi">Tüzel kişi (şirket)</option>
          </Secim>
          <div className="sm:col-span-2"><GonderButonu>Ekle</GonderButonu></div>
        </form>
      </details>
    </div>
  );
}

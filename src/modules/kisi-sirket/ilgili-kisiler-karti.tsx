import { prisma } from "@/core/db/prisma";
import { Girdi, Secim } from "@/core/ui/form";
import { GonderButonu } from "@/core/ui/gonder-butonu";
import { TelefonGirdisi } from "@/core/ui/telefon-girdisi";
import { ilgiliKisiEkle, ilgiliKisiEkBilgiKaydet, ilgiliKisiGeriAl, ilgiliKisiSifatEkle, ilgiliKisiKaldir } from "./actions";
import { SifatGirdisi } from "./sifat-girdisi";
import { EkBilgiSatirlari } from "./ek-bilgi-satirlari";

// Dosyada "ilgili kisi": taraf olmayan ama buro acisindan ilgili (ör. muşteki sirketin yetkilisi).
function ekBilgiler(v: unknown): { ad: string; deger: string }[] {
  return Array.isArray(v) ? (v as { ad: string; deger: string }[]).filter((e) => e && typeof e.ad === "string") : [];
}

export async function IlgiliKisilerKarti({ dosyaId }: { dosyaId: string }) {
  const [kayitlar, adaylar] = await Promise.all([
    prisma.dosyaIlgiliKisi.findMany({
      where: { dosyaId },
      include: { musteri: { select: { id: true, adSoyadUnvan: true, eposta: true, telefonlar: { select: { telefon: true }, orderBy: { siraNo: "asc" } } } } },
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
          {k.sifat?.split(" + ").filter(Boolean).map((s) => <span key={s} className="rounded-md bg-[#4a3a1c] px-2 py-0.5 text-xs text-[#f0c97a]">{s}</span>)}
          {k.musteri.telefonlar.map((t) => <span key={t.telefon} className="text-xs text-white/70">{t.telefon}</span>)}
          {k.musteri.eposta && <span className="text-xs text-white/70">{k.musteri.eposta}</span>}
          <form action={ilgiliKisiKaldir.bind(null, dosyaId, k.id)} className="ml-auto">
            <button className="text-xs text-white/50 hover:text-white">Kaldır</button>
          </form>
          <div className="basis-full pl-1 text-xs text-white/70">
            {ekBilgiler(k.ekBilgiler).map((e, i) => (
              <form key={i} action={ilgiliKisiEkBilgiKaydet.bind(null, dosyaId, k.id)} className="flex items-center gap-2 py-0.5">
                <input type="hidden" name="sira" value={i} />
                <span className="text-white/50">{e.ad}:</span> <span>{e.deger}</span>
                <button name="sil" value="1" className="text-white/40 hover:text-white">×</button>
              </form>
            ))}
            <details>
              <summary className="cursor-pointer text-[#6db8ff]">+ Bilgi / sıfat ekle</summary>
              <form action={ilgiliKisiSifatEkle.bind(null, dosyaId, k.id)} className="mt-1 grid gap-2 sm:grid-cols-3">
                <div className="sm:col-span-2"><SifatGirdisi /></div>
                <GonderButonu>Sıfat ekle</GonderButonu>
              </form>
              <form action={ilgiliKisiEkBilgiKaydet.bind(null, dosyaId, k.id)} className="mt-1 grid gap-2 sm:grid-cols-3">
                <Girdi name="ekAd" placeholder="Bilgi adı" required />
                <Girdi name="ekDeger" placeholder="Değeri" required />
                <GonderButonu>Kaydet</GonderButonu>
              </form>
            </details>
          </div>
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
          <SifatGirdisi />
          <Girdi name="yeniAd" placeholder="Listede yoksa adını elle yaz (yeni kayıt açılır)" />
          <Secim name="yeniTip" defaultValue="gercek_kisi">
            <option value="gercek_kisi">Gerçek kişi</option>
            <option value="tuzel_kisi">Tüzel kişi (şirket)</option>
          </Secim>
          <TelefonGirdisi name="telefon" aria-label="Telefon" />
          <Girdi name="eposta" type="email" placeholder="E-posta" />
          <EkBilgiSatirlari />
          <div className="sm:col-span-2"><GonderButonu>Ekle</GonderButonu></div>
        </form>
      </details>
    </div>
  );
}

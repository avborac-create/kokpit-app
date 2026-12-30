import Link from "next/link";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { prisma } from "@/core/db/prisma";
import { redirect } from "next/navigation";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { TL, donemAdi, toplam } from "./hesap";
import { devirBul, kisiAvansDurumu } from "./veri";
import { YeniFoy } from "./yeni-foy";
import { AvansDokumu } from "./avans-dokumu";
import { DonemSecici } from "./donem-secici";
import { Kabuk } from "./kabuk";
import { sayi } from "./hesap";

// Araclar > Masraf Foyu Teslimi: aylik harcama foyleri. Avanslar ayri defterde (Avans Defteri).
export default async function MasrafFoyuSayfasi({ searchParams }: { searchParams: Promise<{ tum?: string; kisi?: string }> }) {
  const k = await mevcutKullanici();
  if (!k) redirect("/kokpit");
  // Menuden girince dogrudan kendi foyun acilir (donemler sekmede): satiri olan, henuz verilmemis en yeni foy.
  const { tum, kisi } = await searchParams;
  if (!tum) {
    const finans = await ekonomiDuzenleyebilirMi();
    const hedef = kisi && kisi !== k.kullaniciId && (silebilirMi(k.rol) || finans) ? kisi : k.kullaniciId;
    const kendisi = hedef === k.kullaniciId || silebilirMi(k.rol);
    const devir = await devirBul(hedef);
    const onunkiler = await prisma.masrafFoyu.findMany({
      // Baskasinin foyunu yonetici degilse yalniz verilmis haliyle gorur.
      where: { kisiId: hedef, ...(devir ? { donem: { gte: devir.donem } } : {}), ...(kendisi ? {} : { durum: "TESLIM" }) },
      orderBy: [{ donem: "desc" }, { olusturmaTarihi: "desc" }],
      select: { id: true, durum: true, _count: { select: { satirlar: { where: { iptalZamani: null } } } } },
    });
    // Kendi foyunde verilmeyi bekleyen, baskasinda verilmis en yeni foy acilir.
    const acilacak = onunkiler.find((f) => (hedef === k.kullaniciId ? f.durum !== "TESLIM" : f.durum === "TESLIM") && f._count.satirlar > 0) ?? onunkiler[0];
    if (acilacak) redirect(`/kokpit/masraf-foyu/${acilacak.id}`);
    const simdi = new Date();
    return (
      <Kabuk k={k} kisiId={hedef} sekme="harcama" harcamaYolu={`/kokpit/masraf-foyu?kisi=${hedef}`} avansGorur={kendisi}>
        <DonemSecici donemler={[]} acikId="" kisiId={hedef} bugunDonem={`${simdi.getFullYear()}-${String(simdi.getMonth() + 1).padStart(2, "0")}`} acabilir={kendisi} />
        <p className="px-1 py-4 text-sm text-white/50">Açık föy yok.</p>
      </Kabuk>
    );
  }
  const yonetici = silebilirMi(k.rol);
  const finans = await ekonomiDuzenleyebilirMi();
  const foyler = await prisma.masrafFoyu.findMany({
    // Finans yetkilisi sunulan tum foyleri, veri girisi yapan kendisine sunulanlari da gorur.
    where: yonetici ? {} : { OR: [{ kisiId: k.kullaniciId }, finans ? { durum: "TESLIM" } : { islemciId: k.kullaniciId, durum: "TESLIM" }] },
    orderBy: [{ donem: "desc" }, { olusturmaTarihi: "desc" }],
    include: { satirlar: { select: { tutar: true, iptalZamani: true, teyitGerekli: true, finansSorunu: true } } },
    take: 120,
  });
  const kisiler = yonetici
    ? (await prisma.kullanici.findMany({ where: { aktifMi: true }, select: { id: true, adSoyad: true }, orderBy: { adSoyad: "asc" } })).map((x) => ({ id: x.id, ad: x.adSoyad }))
    : [{ id: k.kullaniciId, ad: k.adSoyad }];
  const durum = await kisiAvansDurumu(k.kullaniciId);
  const simdi = new Date();
  const avanslar = await prisma.masrafAvansi.findMany({ where: { kisiId: k.kullaniciId, iptalZamani: null, tarih: { lte: simdi } }, orderBy: [{ tarih: "desc" }, { olusturmaTarihi: "desc" }] });
  const bugunDonem = `${simdi.getFullYear()}-${String(simdi.getMonth() + 1).padStart(2, "0")}`;

  return (
    <div className="pt-3">
      <h1 className="text-2xl font-semibold tracking-tight text-white">Masraf Föyü Teslimi · Tüm föyler</h1>
      <p className="mb-4 mt-1 text-sm text-white/55">Aylık harcama föyleri burada; alınan avanslar ayrı bir defterde tutulur, teslimde üzerimizdeki güncel avans otomatik hesaplanır.</p>

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="glass self-start overflow-hidden rounded-xl text-sm">
          <AvansDokumu toplamTutar={durum.avans} avanslar={avanslar.map((v) => ({ id: v.id, tur: v.tur, tarih: v.tarih.toISOString().slice(0, 10), tutar: sayi(v.tutar), mecra: v.mecra, aciklama: v.aciklama }))} />
        </div>
        <div className="glass rounded-xl p-3">
          <p className="text-xs text-white/50">Föylerdeki harcama (toplam)</p>
          <p className="text-lg font-semibold text-white">{TL(durum.harcama)}</p>
        </div>
        <Link href="/kokpit/masraf-foyu/avanslar" className="glass rounded-xl p-3 hover:bg-white/10">
          <p className="text-xs text-white/50">Üzerimizdeki güncel avans · Avans Defteri →</p>
          <p className={`text-lg font-semibold ${durum.bakiye < 0 ? "text-red-300" : "text-emerald-300"}`}>{TL(durum.bakiye)}</p>
        </Link>
      </div>

      <YeniFoy kisiler={kisiler} bugunDonem={bugunDonem} kendiId={k.kullaniciId} />

      <div className="glass overflow-x-auto rounded-xl">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-white/50">
            <tr>
              <th className="px-3 py-2">Dönem</th>
              {(yonetici || finans) && <th className="px-3 py-2">Masrafı yapan</th>}
              <th className="px-3 py-2 text-right">Harcama</th>
              <th className="px-3 py-2 text-right">Güncel avans (teslimde)</th>
              <th className="px-3 py-2">Durum</th>
            </tr>
          </thead>
          <tbody>
            {foyler.map((f) => {
              const teyit = f.satirlar.filter((s) => !s.iptalZamani && s.teyitGerekli).length;
              const sorun = f.satirlar.filter((s) => !s.iptalZamani && s.finansSorunu).length;
              const [etiket, renk] =
                f.durum !== "TESLIM" ? ["Taslak", "border-amber-400/50 text-amber-300"]
                : sorun ? [`Sorunlu kalem: ${sorun}`, "border-red-400/50 text-red-300"]
                : f.finansOnayZamani ? ["Finans onayladı", "border-emerald-400/50 text-emerald-300"]
                : ["Finans onayı bekliyor", "border-sky-400/50 text-sky-300"];
              return (
                <tr key={f.id} className="border-t border-white/10 hover:bg-white/5">
                  <td className="px-3 py-2">
                    <Link href={`/kokpit/masraf-foyu/${f.id}`} className="text-white underline-offset-2 hover:underline">
                      {donemAdi(f.donem, f.etiket)}
                    </Link>
                  </td>
                  {(yonetici || finans) && <td className="px-3 py-2 text-white/70">{f.kisiAdi}</td>}
                  <td className="px-3 py-2 text-right">{TL(toplam(f.satirlar))}</td>
                  <td className="px-3 py-2 text-right text-white/70">{f.teslimBakiye != null ? TL(Number(f.teslimBakiye)) : "—"}</td>
                  <td className="px-3 py-2">
                    <span className={`whitespace-nowrap rounded-full border px-2 py-0.5 text-xs ${renk}`}>{etiket}</span>
                    {teyit > 0 && <span className="ml-2 text-xs text-amber-300">{teyit} satır teyit bekliyor</span>}
                  </td>
                </tr>
              );
            })}
            {foyler.length === 0 && (
              <tr>
                <td colSpan={5} className="px-3 py-6 text-center text-white/45">
                  Henüz föy yok. Yukarıdan dönemi seçip föy açın.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

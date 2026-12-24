import Link from "next/link";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { prisma } from "@/core/db/prisma";
import { redirect } from "next/navigation";
import { TL, donemAdi, toplam } from "./hesap";
import { avansDokumu, kisiAvansDurumu } from "./veri";
import { AvansOzeti } from "./avans-ozeti";
import { YeniFoy } from "./yeni-foy";

// Araclar > Masraf Foyu Teslimi: aylik harcama foyleri. Avanslar ayri defterde (Avans Defteri).
export default async function MasrafFoyuSayfasi() {
  const k = await mevcutKullanici();
  if (!k) redirect("/kokpit");
  const yonetici = silebilirMi(k.rol);
  const foyler = await prisma.masrafFoyu.findMany({
    where: yonetici ? {} : { kisiId: k.kullaniciId },
    orderBy: [{ donem: "desc" }, { olusturmaTarihi: "desc" }],
    include: { satirlar: { select: { tutar: true, iptalZamani: true, teyitGerekli: true } } },
    take: 120,
  });
  const kisiler = yonetici
    ? (await prisma.kullanici.findMany({ where: { aktifMi: true }, select: { id: true, adSoyad: true }, orderBy: { adSoyad: "asc" } })).map((x) => ({ id: x.id, ad: x.adSoyad }))
    : [{ id: k.kullaniciId, ad: k.adSoyad }];
  const [durum, avanslar] = await Promise.all([kisiAvansDurumu(k.kullaniciId), avansDokumu(k.kullaniciId)]);
  const simdi = new Date();
  const bugunDonem = `${simdi.getFullYear()}-${String(simdi.getMonth() + 1).padStart(2, "0")}`;

  return (
    <div className="pt-3">
      <h1 className="text-2xl font-semibold tracking-tight text-white">Masraf Föyü Teslimi</h1>
      <p className="mb-4 mt-1 text-sm text-white/55">Aylık harcama föyleri burada; alınan avanslar ayrı bir defterde tutulur, teslimde üzerimizdeki güncel avans otomatik hesaplanır.</p>

      <div className="mb-4 grid items-start gap-3 sm:grid-cols-3">
        <AvansOzeti etiket="Alınan avans (toplam)" toplam={durum.avans} satirlar={avanslar} />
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
              {yonetici && <th className="px-3 py-2">Masrafı yapan</th>}
              <th className="px-3 py-2 text-right">Harcama</th>
              <th className="px-3 py-2 text-right">Güncel avans (teslimde)</th>
              <th className="px-3 py-2">Durum</th>
            </tr>
          </thead>
          <tbody>
            {foyler.map((f) => {
              const teyit = f.satirlar.filter((s) => !s.iptalZamani && s.teyitGerekli).length;
              return (
                <tr key={f.id} className="border-t border-white/10 hover:bg-white/5">
                  <td className="px-3 py-2">
                    <Link href={`/kokpit/masraf-foyu/${f.id}`} className="text-white underline-offset-2 hover:underline">
                      {donemAdi(f.donem, f.etiket)}
                    </Link>
                  </td>
                  {yonetici && <td className="px-3 py-2 text-white/70">{f.kisiAdi}</td>}
                  <td className="px-3 py-2 text-right">{TL(toplam(f.satirlar))}</td>
                  <td className="px-3 py-2 text-right text-white/70">{f.teslimBakiye != null ? TL(Number(f.teslimBakiye)) : "—"}</td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full border px-2 py-0.5 text-xs ${f.durum === "TESLIM" ? "border-emerald-400/50 text-emerald-300" : "border-amber-400/50 text-amber-300"}`}>{f.durum === "TESLIM" ? "Teslim edildi" : "Taslak"}</span>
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

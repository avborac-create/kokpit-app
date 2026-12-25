import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { AYLAR, GRUPLAR, TOPLAMA_GIRMEYEN } from "@/modules/buro-gider/sabitler";
import { AracCubugu, GiderSatiri, KalemGizle, type Satir } from "./istemci";

const para = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 });
const tarihBicimi = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });

export default async function BuroGiderleriSayfasi({ searchParams }: { searchParams: Promise<{ yil?: string; ay?: string; g?: string; gizli?: string }> }) {
  const k = await mevcutKullanici();
  if (!k) redirect("/giris");
  if (!silebilirMi(k.rol)) redirect("/kokpit");
  const sp = await searchParams;
  const simdi = new Date();
  const yil = Number(sp.yil) || simdi.getFullYear();
  const ay = Math.min(12, Math.max(1, Number(sp.ay) || simdi.getMonth() + 1));
  const gorunum = sp.g === "yil" ? "yil" : "ay";
  const gizliGoster = sp.gizli === "1";

  const [kalemler, kayitlar] = await Promise.all([
    prisma.buroGiderKalemi.findMany({ orderBy: [{ grup: "asc" }, { sira: "asc" }, { ad: "asc" }] }),
    prisma.buroGiderKaydi.findMany({
      where: { yil },
      include: { izler: { orderBy: { tarih: "desc" }, take: 10 } },
    }),
  ]);
  const kayitHaritasi = new Map(kayitlar.map((r) => [`${r.kalemId}|${r.ay}`, r]));
  const sayi = (d: unknown) => (d === null || d === undefined ? null : Number(d));
  const toplam = (a: number, gruplar?: (g: string) => boolean) =>
    kayitlar.filter((r) => r.ay === a && r.durum === "GIRILDI" && r.tutar !== null && (!gruplar || gruplar(kalemler.find((x) => x.id === r.kalemId)?.grup ?? ""))).reduce((t, r) => t + Number(r.tutar), 0);
  const buroToplami = (a: number) => toplam(a, (g) => !TOPLAMA_GIRMEYEN.has(g));
  const bekleyenler = kayitlar.filter((r) => r.durum === "BEKLIYOR");

  const href = (o: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const tum = { yil, ay, g: gorunum, gizli: gizliGoster ? "1" : undefined, ...o };
    for (const [a, v] of Object.entries(tum)) if (v !== undefined && v !== "") p.set(a, String(v));
    return `/kokpit/finans/buro-giderleri?${p.toString()}`;
  };
  const sekme = (aktif: boolean) => `rounded-full px-3 py-1 text-xs font-medium ${aktif ? "bg-[var(--accent)] text-black" : "bg-white/[0.07] text-white/70 hover:bg-white/10"}`;

  return (
    <div className="mx-auto max-w-5xl pt-3">
      <Link href="/kokpit/finans" className="text-xs text-white/50 hover:text-white">← Finans</Link>
      <h1 className="mb-1 mt-1 text-2xl font-semibold tracking-tight text-white">Büro Gideri</h1>
      <p className="mb-4 text-sm text-white/55">Büronun aylık genel giderleri: personel, sabit gider, muhasebe, primler. Her değişiklik kayda geçer, iptal geri alınabilir.</p>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Link href={href({ yil: yil - 1 })} className={sekme(false)}>‹</Link>
        <span className="text-sm font-semibold text-white">{yil}</span>
        <Link href={href({ yil: yil + 1 })} className={sekme(false)}>›</Link>
        <span className="mx-2 h-4 w-px bg-white/15" />
        <Link href={href({ g: "ay" })} className={sekme(gorunum === "ay")}>Ay görünümü</Link>
        <Link href={href({ g: "yil" })} className={sekme(gorunum === "yil")}>Yıl tablosu</Link>
        <Link href={href({ gizli: gizliGoster ? undefined : "1" })} className={sekme(gizliGoster)}>Gizli kalemler</Link>
      </div>

      {bekleyenler.length > 0 && (
        <div className="mb-4 rounded-xl border border-[#f2b04c]/40 bg-[#f2b04c]/10 p-3 text-sm text-[#f2b04c]">
          {bekleyenler.length} kalemin tutarı bekleniyor:{" "}
          {bekleyenler.map((r) => {
            const kalem = kalemler.find((x) => x.id === r.kalemId);
            return (
              <Link key={r.id} href={href({ ay: r.ay, g: "ay" })} className="mr-2 underline">
                {kalem?.ad} ({AYLAR[r.ay - 1]})
              </Link>
            );
          })}
        </div>
      )}

      {gorunum === "ay" ? (
        <>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {AYLAR.map((a, i) => (
              <Link key={a} href={href({ ay: i + 1 })} className={sekme(ay === i + 1)}>
                {a}
              </Link>
            ))}
          </div>
          <div className="glass mb-4 grid grid-cols-2 gap-3 rounded-2xl p-4 sm:grid-cols-4">
            <Ozet ad={`${AYLAR[ay - 1]} büro gideri`} deger={para.format(buroToplami(ay))} renk="#f2b04c" />
            {GRUPLAR.map((g) => (
              <Ozet key={g.k} ad={g.ad.split(" (")[0]} deger={para.format(toplam(ay, (x) => x === g.k))} renk={g.renk} />
            ))}
          </div>
          <AracCubugu yil={yil} ay={ay} kalemSayisi={kalemler.length} />
          {GRUPLAR.map((g) => {
            const liste = kalemler.filter((x) => x.grup === g.k && (x.aktif || gizliGoster));
            if (!liste.length) return null;
            return (
              <section key={g.k} className="mb-5">
                <h2 className="mb-1 border-l-4 pl-2 text-sm font-semibold text-white" style={{ borderLeftColor: g.renk }}>
                  {g.ad}
                  {TOPLAMA_GIRMEYEN.has(g.k) && <span className="ml-2 text-[11px] font-normal text-white/45">büro toplamına katılmaz</span>}
                  <span className="float-right tabular-nums" style={{ color: g.renk }}>{para.format(toplam(ay, (x) => x === g.k))}</span>
                </h2>
                {liste.map((kalem) => {
                  const r = kayitHaritasi.get(`${kalem.id}|${ay}`);
                  const s: Satir = {
                    kalemId: kalem.id,
                    ad: kalem.ad,
                    kanal: kalem.kanal,
                    aktif: kalem.aktif,
                    kayitId: r?.id ?? null,
                    tutar: sayi(r?.tutar),
                    durum: r?.durum ?? null,
                    aciklama: r?.aciklama ?? null,
                    izler: (r?.izler ?? []).map((z) => ({ islem: z.islem, eski: sayi(z.eskiTutar), yeni: sayi(z.yeniTutar), kim: z.kimAdi, tarih: tarihBicimi.format(z.tarih) })),
                  };
                  return (
                    <div key={kalem.id}>
                      <GiderSatiri s={s} yil={yil} ay={ay} />
                      {gizliGoster && <KalemGizle id={kalem.id} aktif={kalem.aktif} />}
                    </div>
                  );
                })}
              </section>
            );
          })}
          {kalemler.length === 0 && <p className="text-sm text-white/55">Henüz gider kalemi yok. Yukarıdaki &quot;2026 Excel verisini aktar&quot; düğmesiyle finans yetkilisinin tablosunu getirebilir ya da yeni kalem ekleyebilirsiniz.</p>}
        </>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-xs">
            <thead>
              <tr className="text-white/50">
                <th className="py-1 pr-2 text-left font-medium">Kalem</th>
                {AYLAR.map((a, i) => (
                  <th key={a} className="px-1 py-1 text-right font-medium">
                    <Link href={href({ ay: i + 1, g: "ay" })} className="hover:text-white">{a.slice(0, 3)}</Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {GRUPLAR.map((g) => {
                const liste = kalemler.filter((x) => x.grup === g.k && (x.aktif || gizliGoster));
                if (!liste.length) return null;
                return [
                  <tr key={g.k}>
                    <td colSpan={13} className="pt-3 text-sm font-semibold text-white" style={{ color: g.renk }}>{g.ad}</td>
                  </tr>,
                  ...liste.map((kalem) => (
                    <tr key={kalem.id} className="border-b border-white/[0.06]">
                      <td className="py-1 pr-2 text-white/85">{kalem.ad}</td>
                      {AYLAR.map((a, i) => {
                        const r = kayitHaritasi.get(`${kalem.id}|${i + 1}`);
                        return (
                          <td key={a} className={`px-1 py-1 text-right tabular-nums ${r?.durum === "IPTAL" ? "text-white/30 line-through" : r?.durum === "BEKLIYOR" ? "text-[#f2b04c]" : "text-white/85"}`}>
                            {r ? (r.tutar === null ? "?" : Number(r.tutar).toLocaleString("tr-TR", { maximumFractionDigits: 0 })) : ""}
                          </td>
                        );
                      })}
                    </tr>
                  )),
                ];
              })}
              <tr className="border-t border-white/20 font-semibold text-white">
                <td className="py-1.5 pr-2">Büro gideri toplamı</td>
                {AYLAR.map((a, i) => (
                  <td key={a} className="px-1 py-1.5 text-right tabular-nums">{buroToplami(i + 1) ? buroToplami(i + 1).toLocaleString("tr-TR", { maximumFractionDigits: 0 }) : ""}</td>
                ))}
              </tr>
            </tbody>
          </table>
          <p className="mt-2 text-[11px] text-white/40">Tutarı düzeltmek için ay başlığına tıklayıp Ay görünümüne geçin. Ayhan Sınmaz listesi büro toplamına katılmaz.</p>
        </div>
      )}
    </div>
  );
}

function Ozet({ ad, deger, renk }: { ad: string; deger: string; renk: string }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">{ad}</p>
      <p className="text-lg font-semibold tabular-nums" style={{ color: renk }}>{deger}</p>
    </div>
  );
}

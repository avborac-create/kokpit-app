import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { gun, tl } from "../tahsilat-yonetimi/bicim";
import { ArkadaEsitle } from "../arkada-esitle";
import { kasaSatirlari, type KasaSatiri } from "./kasa-veri";
import { GeriAlDugmesi, KasaGirisi, SatirDuzelt } from "./kasa-formlari";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const GORUNUMLER = [
  { k: "hareketler", ad: "Gelen ve giden" },
  { k: "personel", ad: "Personele verilen" },
  { k: "kodlar", ad: "Ne için" },
  { k: "sayim", ad: "Sayımlar" },
];
const ayAdi = (a: string) => new Date(`${a}-01T00:00:00Z`).toLocaleDateString("tr-TR", { month: "long", year: "numeric", timeZone: "UTC" });
const topla = (l: KasaSatiri[], yon: "GIRIS" | "CIKIS") => l.reduce((t, s) => t + (s.tur !== "SAYIM" && s.yon === yon ? s.tutar : 0), 0);
// Kasa kodları: 20 avans, 21 maaş/prim/harcırah, 11 personelden iade
const AVANS = 20;
const IADE = 11;
const HUCRE = "px-3 py-2 align-top";
const SAG = `${HUCRE} whitespace-nowrap text-right tabular-nums`;

export default async function NakitKasaSayfasi({ searchParams }: { searchParams: Promise<{ ay?: string; g?: string; kisi?: string }> }) {
  const k = await mevcutKullanici();
  if (!k) redirect("/giris");
  if (!silebilirMi(k.rol)) redirect("/kokpit/finans");
  const p = await searchParams;
  const gorunum = GORUNUMLER.find((x) => x.k === p.g)?.k ?? "hareketler";

  const [satirlar, kodlar, tumKisiler, sayimlar, silinenler, nakitHesap] = await Promise.all([
    kasaSatirlari(),
    prisma.kasaKodu.findMany({ where: { aktifMi: true }, orderBy: { no: "asc" } }),
    prisma.kullanici.findMany({ select: { id: true, adSoyad: true, aktifMi: true }, orderBy: { adSoyad: "asc" } }),
    prisma.kasaSayimi.findMany({ orderBy: [{ tarih: "desc" }, { olusturmaTarihi: "desc" }], take: 30 }),
    prisma.kasaHareketi.findMany({ where: { iptalZamani: { not: null } }, include: { kod: true }, orderBy: { iptalZamani: "desc" }, take: 20 }),
    prisma.paraHesabi.findFirst({ where: { tur: "NAKIT", aktifMi: true }, orderBy: { sira: "asc" } }),
  ]);
  const kisiAdi = new Map(tumKisiler.map((x) => [x.id, x.adSoyad]));
  const kisiler = tumKisiler.filter((x) => x.aktifMi).map((x) => ({ id: x.id, adSoyad: x.adSoyad }));
  const kodListesi = kodlar.map((x) => ({ id: x.id, no: x.no, ad: x.ad, yon: x.yon, personelMi: x.personelMi }));
  const bakiye = satirlar.at(-1)?.bakiye ?? 0;
  const sonSayim = sayimlar.find((s) => !s.iptalZamani);

  const buAy = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" }).slice(0, 7);
  const aylar = [...new Set([buAy, ...satirlar.map((s) => s.tarih.slice(0, 7))])].sort().reverse();
  const ay = p.ay === "tumu" || aylar.includes(p.ay ?? "") ? p.ay! : buAy;
  const ayin = ay === "tumu" ? satirlar : satirlar.filter((s) => s.tarih.startsWith(ay));
  const devir = ay === "tumu" ? 0 : (satirlar.filter((s) => s.tarih < ay).at(-1)?.bakiye ?? 0);
  const kisi = kisiAdi.has(p.kisi ?? "") ? p.kisi! : "";
  const donem = kisi ? ayin.filter((s) => s.personelId === kisi) : ayin;

  const adres = (x: { ay?: string; g?: string; kisi?: string }) => `/kokpit/finans/kasa?ay=${x.ay ?? ay}&g=${x.g ?? gorunum}${x.kisi ? `&kisi=${x.kisi}` : ""}`;

  const personel = [...new Set(satirlar.map((s) => s.personelId).filter((x): x is string => !!x))].map((id) => {
    const h = satirlar.filter((s) => s.personelId === id);
    const t = (l: KasaSatiri[], f: (s: KasaSatiri) => boolean) => l.filter(f).reduce((a, s) => a + s.tutar, 0);
    const ayinki = h.filter((s) => ay === "tumu" || s.tarih.startsWith(ay));
    const avans = t(h, (s) => s.kodNo === AVANS);
    const iade = t(h, (s) => s.kodNo === IADE);
    return { id, ad: kisiAdi.get(id) ?? "Personel", donemde: t(ayinki, (s) => s.yon === "CIKIS"), ucret: t(ayinki, (s) => s.yon === "CIKIS" && s.kodNo !== AVANS), avans, iade, acik: avans - iade };
  });
  const kodOzeti = new Map<string, { ad: string; yon: string; adet: number; toplam: number }>();
  for (const s of ayin) {
    if (s.tur === "SAYIM") continue;
    const o = kodOzeti.get(`${s.kodNo}${s.yon}`) ?? { ad: s.kodAd, yon: s.yon, adet: 0, toplam: 0 };
    kodOzeti.set(`${s.kodNo}${s.yon}`, { ...o, adet: o.adet + 1, toplam: o.toplam + s.tutar });
  }

  return (
    <div className="mx-auto max-w-5xl pt-3">
      <Link href="/kokpit/finans" className="text-xs text-white/50 hover:underline">
        ← Finans
      </Link>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight text-white">Nakit Kasa</h1>
      <ArkadaEsitle />

      <div className="glass mb-4 rounded-2xl p-4">
        <p className="text-sm text-white/60">Kasada olması gereken nakit</p>
        <p className={`text-3xl font-semibold tabular-nums ${bakiye < 0 ? "text-[#ff9b92]" : "text-white"}`}>{tl(bakiye)}</p>
        <p className="mt-1 text-sm text-white/60">
          {sonSayim ? `Son sayım ${gun(sonSayim.tarih.toISOString().slice(0, 10))}: ${tl(Number(sonSayim.sayilan))}` : <span className="text-[#f2b04c]">Kasa henüz sayılmadı. Bakiyenin doğru başlaması için önce “Kasayı say”a basıp elinizdeki nakdi yazın.</span>}
        </p>
      </div>

      <KasaGirisi kodlar={kodListesi} kisiler={kisiler} nakitHesapId={nakitHesap?.id ?? null} bakiye={bakiye} sayimVar={!!sonSayim} />

      <nav aria-label="Nakit Kasa bölümleri" className="mb-3 flex flex-wrap gap-x-5 gap-y-1 border-b border-white/10">
        {GORUNUMLER.map((x) => (
          <Link key={x.k} href={adres({ g: x.k })} aria-current={gorunum === x.k ? "page" : undefined} className={`-mb-px border-b-2 pb-2 text-sm ${gorunum === x.k ? "border-[var(--accent)] font-semibold text-white" : "border-transparent text-white/60 hover:text-white"}`}>
            {x.ad}
          </Link>
        ))}
      </nav>

      {gorunum !== "sayim" && (
        <form className="mb-3 flex flex-wrap items-center gap-2">
          <input type="hidden" name="g" value={gorunum} />
          <select name="ay" key={ay} defaultValue={ay} aria-label="Ay" className="rounded-md border border-white/20 bg-[#2c2c30] px-3 py-2 text-sm text-white">
            <option value="tumu">Bütün aylar</option>
            {aylar.map((a) => (
              <option key={a} value={a}>
                {ayAdi(a)}
              </option>
            ))}
          </select>
          {gorunum === "hareketler" && kisi && <input type="hidden" name="kisi" value={kisi} />}
          <button className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[#0b1d36]">Göster</button>
          {gorunum === "hareketler" && kisi && (
            <Link href={adres({})} className="text-sm text-[#6db8ff] hover:underline">
              Yalnız {kisiAdi.get(kisi)} gösteriliyor, hepsini göster
            </Link>
          )}
        </form>
      )}

      {gorunum === "hareketler" && (
        <div className="glass overflow-x-auto rounded-2xl">
          <table data-sutun-ayari="kapali" className="w-full text-left text-sm">
            <thead className="text-white/50">
              <tr>
                <th className={`${HUCRE} hidden font-medium sm:table-cell`}>Tarih</th>
                <th className={`${HUCRE} font-medium`}>Açıklama</th>
                <th className={`${SAG} hidden font-medium sm:table-cell`}>Gelen</th>
                <th className={`${SAG} hidden font-medium sm:table-cell`}>Giden</th>
                <th className={`${SAG} hidden font-medium sm:table-cell`}>Kalan</th>
                <th className={`${SAG} font-medium sm:hidden`}>Tutar, kalan</th>
              </tr>
            </thead>
            <tbody>
              {[...donem].reverse().map((s) => (
                <tr key={s.id} className={`border-t border-white/10 ${s.tur === "SAYIM" ? "bg-white/[0.04]" : ""}`}>
                  <td className={`${HUCRE} hidden whitespace-nowrap text-white/65 sm:table-cell`}>{gun(s.tarih)}</td>
                  <td className={`${HUCRE} text-white/90 sm:min-w-44`}>
                    <span className="block text-xs text-white/60 sm:hidden">{gun(s.tarih)}</span>
                    {s.aciklama || s.kodAd}
                    <span className="block text-xs text-white/50">
                      {[s.aciklama ? s.kodAd : null, s.belge, s.tur === "SAYIM" && s.tutar > 0 ? `fark ${s.yon === "GIRIS" ? "+" : "−"}${tl(s.tutar)}` : null].filter(Boolean).join(" · ")}
                    </span>
                    {s.gecmis.length > 1 && <span className="block text-xs text-white/40">{s.gecmis.slice(1).map((g) => `${new Date(g.t).toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" })} ${g.kim}: ${g.ne}`).join("; ")}</span>}
                    {s.tur === "ELLE" && (
                      <SatirDuzelt id={s.id} kodlar={kodListesi} kisiler={kisiler} hareket={{ kodId: s.kodId ?? "", tarih: s.tarih, tutar: s.tutar, aciklama: s.ham, personelId: s.personelId ?? "", belge: s.belge ?? "" }} />
                    )}
                    {s.tahsilat && <SatirDuzelt id={s.id.slice(2)} hesapId={s.tahsilat.hesapId} tahsilat={{ tarih: s.tarih, tutar: s.tutar, gonderen: s.tahsilat.gonderen ?? "", aciklama: s.tahsilat.aciklama ?? "" }} />}
                  </td>
                  <td className={`${SAG} hidden text-[#5fd97a] sm:table-cell`}>{s.tur !== "SAYIM" && s.yon === "GIRIS" ? tl(s.tutar) : ""}</td>
                  <td className={`${SAG} hidden text-[#ff9b92] sm:table-cell`}>{s.tur !== "SAYIM" && s.yon === "CIKIS" ? tl(s.tutar) : ""}</td>
                  <td className={`${SAG} hidden text-white/75 sm:table-cell`}>{tl(s.bakiye)}</td>
                  <td className={`${SAG} sm:hidden`}>
                    {s.tur !== "SAYIM" && (
                      <span className={`block ${s.yon === "GIRIS" ? "text-[#5fd97a]" : "text-[#ff9b92]"}`}>
                        {s.yon === "GIRIS" ? "+" : "−"}
                        {tl(s.tutar)}
                      </span>
                    )}
                    <span className="block text-xs text-white/65">{tl(s.bakiye)}</span>
                  </td>
                </tr>
              ))}
              {ay !== "tumu" && !kisi && (
                <tr className="border-t border-white/10 text-white/60">
                  <td className="hidden sm:table-cell" />
                  <td className={HUCRE}>Önceki aydan devir</td>
                  <td className="hidden sm:table-cell" />
                  <td className="hidden sm:table-cell" />
                  <td className={SAG}>{tl(devir)}</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="border-t border-white/20 font-semibold text-white">
                <td className="hidden sm:table-cell" />
                <td className={HUCRE}>Toplam</td>
                <td className={`${SAG} hidden sm:table-cell`}>{tl(topla(donem, "GIRIS"))}</td>
                <td className={`${SAG} hidden sm:table-cell`}>{tl(topla(donem, "CIKIS"))}</td>
                <td className={`${SAG} hidden sm:table-cell`}>{kisi ? "" : tl(donem.at(-1)?.bakiye ?? devir)}</td>
                <td className={`${SAG} sm:hidden`}>
                  <span className="block text-[#5fd97a]">+{tl(topla(donem, "GIRIS"))}</span>
                  <span className="block text-[#ff9b92]">−{tl(topla(donem, "CIKIS"))}</span>
                  {!kisi && <span className="block text-xs text-white/65">{tl(donem.at(-1)?.bakiye ?? devir)}</span>}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {gorunum === "personel" && (
        <div className="glass overflow-x-auto rounded-2xl">
          <table data-sutun-ayari="kapali" className="w-full text-left text-sm">
            <thead className="text-white/50">
              <tr>
                <th className={`${HUCRE} font-medium`}>Personel</th>
                <th className={`${SAG} font-medium`}>{ay === "tumu" ? "Toplam verilen" : "Bu ay verilen"}</th>
                <th className={`${SAG} font-medium`}>Maaş, prim, harcırah</th>
                <th className={`${SAG} font-medium`}>Avans (tüm aylar)</th>
                <th className={`${SAG} font-medium`}>Geri getirdiği</th>
                <th className={`${SAG} font-medium`}>Üzerinde kalan avans</th>
              </tr>
            </thead>
            <tbody>
              {personel.map((o) => (
                <tr key={o.id} className="border-t border-white/10">
                  <td className={HUCRE}>
                    <Link href={adres({ g: "hareketler", kisi: o.id })} className="text-[#6db8ff] hover:underline">
                      {o.ad}
                    </Link>
                  </td>
                  <td className={`${SAG} font-semibold text-white`}>{tl(o.donemde)}</td>
                  <td className={`${SAG} text-white/75`}>{tl(o.ucret)}</td>
                  <td className={`${SAG} text-white/75`}>{tl(o.avans)}</td>
                  <td className={`${SAG} text-white/75`}>{tl(o.iade)}</td>
                  <td className={`${SAG} ${o.acik > 0 ? "text-[#f2b04c]" : "text-white/75"}`}>{tl(o.acik)}</td>
                </tr>
              ))}
              {personel.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-3 py-3 text-white/55">
                    Personele verilen nakit henüz yok. Yukarıdan “Personele verildi” ile ekleyin.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {gorunum === "kodlar" && (
        <ul className="glass divide-y divide-white/10 rounded-2xl px-4 text-sm">
          {[...kodOzeti.values()].sort((a, b) => b.toplam - a.toplam).map((o) => (
            <li key={o.ad + o.yon} className="flex justify-between gap-4 py-2.5">
              <span className="text-white/90">
                {o.ad} <span className="text-white/50">({o.adet})</span>
              </span>
              <span className={`whitespace-nowrap tabular-nums ${o.yon === "GIRIS" ? "text-[#5fd97a]" : "text-[#ff9b92]"}`}>
                {o.yon === "GIRIS" ? "+" : "−"}
                {tl(o.toplam)}
              </span>
            </li>
          ))}
          {kodOzeti.size === 0 && <li className="py-3 text-white/55">Bu ay hareket yok.</li>}
        </ul>
      )}

      {gorunum === "sayim" && (
        <ul className="glass divide-y divide-white/10 rounded-2xl px-4 text-sm">
          {sayimlar.map((s) => (
            <li key={s.id} className={`flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2.5 ${s.iptalZamani ? "text-white/40" : "text-white/90"}`}>
              <span>
                {gun(s.tarih.toISOString().slice(0, 10))}: {tl(Number(s.sayilan))} sayıldı
                <span className="block text-xs text-white/50">
                  {s.iptalZamani ? `Geri alındı (${s.iptalEden ?? "?"})` : `Beklenen ${tl(Number(s.beklenen))}, fark ${tl(Number(s.fark))}`}
                  {s.aciklama && ` · ${s.aciklama}`}
                  {s.olusturanId && ` · ${kisiAdi.get(s.olusturanId) ?? ""}`}
                </span>
              </span>
              <GeriAlDugmesi id={s.id} tur="SAYIM" iptalMi={!!s.iptalZamani} />
            </li>
          ))}
          {sayimlar.length === 0 && <li className="py-3 text-white/55">Henüz sayım yok.</li>}
        </ul>
      )}

      {silinenler.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="w-fit cursor-pointer text-white/55">Silinenler ({silinenler.length})</summary>
          <ul className="glass mt-2 divide-y divide-white/10 rounded-2xl px-4">
            {silinenler.map((h) => (
              <li key={h.id} className="flex flex-wrap justify-between gap-3 py-2 text-white/60">
                <span>
                  {gun(h.tarih.toISOString().slice(0, 10))} · {h.kod.ad} · {tl(Number(h.tutar))}
                  {h.aciklama && ` · ${h.aciklama}`}
                </span>
                <GeriAlDugmesi id={h.id} tur="HAREKET" iptalMi />
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

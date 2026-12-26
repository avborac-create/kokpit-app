import Link from "next/link";
import { redirect } from "next/navigation";
import { modulErisimiVarMi } from "@/core/auth/modul-izni";
import { adiVarMi, tahsilatKayitlari, type Kayit, type Kimden } from "@/modules/tahsilat/lib/kayitlar";
import { sade } from "@/modules/tahsilat/lib/oku";
import { ArkadaEsitle } from "../arkada-esitle";
import { gun, tl } from "../tahsilat-yonetimi/bicim";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Kendi verisi yoktur: her satırı Tahsilat Tablosu'ndan (Genel + Sigorta) hesaplanır.
const EN_COK = 200;
const SIRALAR: { k: Kimden | "TOPLAM"; ad: string }[] = [
  { k: "MUVEKKIL", ad: "Müvekkilin ödediği" },
  { k: "DOSYA", ad: "Dosyasından gelen" },
  { k: "BELIRSIZ", ad: "Ayrılmamış" },
  { k: "TOPLAM", ad: "Toplam" },
];
const ayAdi = (a: string) => new Date(`${a}-01T00:00:00Z`).toLocaleDateString("tr-TR", { month: "long", year: "numeric", timeZone: "UTC" });
const SECIM = "rounded-md border border-white/20 bg-[#2c2c30] px-3 py-2 text-sm text-white outline-none focus:border-[var(--accent)]";
const HUCRE = "px-3 py-2 align-top";
const SAG = `${HUCRE} whitespace-nowrap text-right tabular-nums`;
// Şirket türü ekleri ve yazım farkları aynı müvekkili bölmesin.
const anahtar = (ad: string) => sade(ad).replace(/[/+-]/g, " ").replace(/\b(a s|as|anonim|limited|ltd|sti|sirketi|sirket)\b/g, " ").replace(/\s+/g, " ").trim() || sade(ad);

type Toplam = Record<Kimden | "TOPLAM", number>;
const bos = (): Toplam => ({ MUVEKKIL: 0, DOSYA: 0, BELIRSIZ: 0, TOPLAM: 0 });
const ekle = (t: Toplam, k: Kayit) => {
  t[k.kimden] += k.tutar ?? 0;
  t.TOPLAM += k.tutar ?? 0;
};

export default async function MuvekkilNakitAkisiSayfasi({ searchParams }: { searchParams: Promise<{ donem?: string; ara?: string; sira?: string; kim?: string }> }) {
  if (!(await modulErisimiVarMi("finans"))) redirect("/kokpit");
  const p = await searchParams;
  const kayitlar = (await tahsilatKayitlari()).filter((k) => k.tutar !== null && adiVarMi(k));
  const aylar = [...new Set(kayitlar.map((k) => k.donem).filter((d): d is string => !!d))].sort().reverse();
  const yillar = [...new Set(aylar.map((a) => a.slice(0, 4)))];
  const donem = p.donem === "tumu" || aylar.includes(p.donem ?? "") || yillar.includes(p.donem ?? "") ? p.donem! : (yillar[0] ?? "tumu");
  const ara = (p.ara ?? "").trim().slice(0, 100);
  const sira = SIRALAR.find((s) => s.k === p.sira)?.k ?? "MUVEKKIL";
  const kim = p.kim ?? "";

  const donemdeki = kayitlar.filter((k) => donem === "tumu" || k.donem?.startsWith(donem));
  const genel = bos();
  const muvekkilsiz = donemdeki.filter((k) => !k.muvekkil);
  const harita = new Map<string, { ad: string; toplam: Toplam; adet: number; son: string | null; satirlar: Kayit[] }>();
  for (const k of donemdeki) {
    if (!k.muvekkil) continue;
    const a = anahtar(k.muvekkil);
    const o = harita.get(a) ?? { ad: k.muvekkil, toplam: bos(), adet: 0, son: null, satirlar: [] };
    ekle(o.toplam, k);
    ekle(genel, k);
    o.adet++;
    if (k.tarih && (!o.son || k.tarih > o.son)) o.son = k.tarih;
    o.satirlar.push(k);
    harita.set(a, o);
  }
  const liste = [...harita.entries()].filter(([a, o]) => !ara || a.includes(sade(ara)) || sade(o.ad).includes(sade(ara))).sort(([, a], [, b]) => b.toplam[sira] - a.toplam[sira] || b.toplam.TOPLAM - a.toplam.TOPLAM);
  const secili = harita.get(kim);
  const adres = (x: Record<string, string>) => `?${new URLSearchParams({ donem, sira, ...(ara ? { ara } : {}), ...x })}`;

  return (
    <div className="mx-auto max-w-5xl pt-3">
      <Link href="/kokpit/finans" className="text-xs text-white/50 hover:underline">
        ← Finans
      </Link>
      <h1 className="mb-3 text-2xl font-semibold tracking-tight text-white">Müvekkil Nakit Akışı</h1>
      <ArkadaEsitle />
      <form className="mb-3 flex flex-wrap items-center gap-2" role="search">
        <select name="donem" key={donem} defaultValue={donem} aria-label="Dönem" className={SECIM}>
          <option value="tumu">Bütün yıllar</option>
          {yillar.map((y) => (
            <optgroup key={y} label={y}>
              <option value={y}>{y} (bütün yıl)</option>
              {aylar.filter((a) => a.startsWith(y)).map((a) => (
                <option key={a} value={a}>
                  {ayAdi(a)}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <input name="ara" type="search" defaultValue={ara} placeholder="Müvekkil adı" aria-label="Müvekkil adı ara" className={`${SECIM} min-w-0 flex-1 basis-44`} />
        <input type="hidden" name="sira" value={sira} />
        <button className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[#0b1d36]">Göster</button>
      </form>

      {secili ? (
        <section>
          <Link href={adres({})} className="text-sm text-[#6db8ff] hover:underline">
            ← Bütün müvekkiller
          </Link>
          <h2 className="mt-2 text-lg font-semibold text-white">{secili.ad}</h2>
          <p className="mb-3 text-sm text-white/70">
            Kendisinin ödediği <b className="tabular-nums text-white">{tl(secili.toplam.MUVEKKIL)}</b> · dosyasından gelen <b className="tabular-nums text-white">{tl(secili.toplam.DOSYA)}</b>
            {secili.toplam.BELIRSIZ !== 0 && (
              <>
                {" "}
                · ayrılmamış <b className="tabular-nums text-white">{tl(secili.toplam.BELIRSIZ)}</b>
              </>
            )}
          </p>
          <ul className="glass divide-y divide-white/10 rounded-2xl px-4 text-sm">
            {secili.satirlar.slice(0, EN_COK).map((k) => (
              <li key={k.id} className="flex justify-between gap-4 py-2.5">
                <span className="min-w-0 break-words text-white/85">
                  {k.tarih ? gun(k.tarih) : `${k.donem ? ayAdi(k.donem) : k.sayfa}, tarih yok`} · {SIRALAR.find((s) => s.k === k.kimden)!.ad}
                  <span className="block text-xs text-white/55">{[k.odeyen ?? k.karsiTaraf, k.odemeTuru, k.dosyaNo, k.kanal].filter(Boolean).join(" · ")}</span>
                </span>
                <b className="whitespace-nowrap font-medium tabular-nums text-white">{tl(k.tutar!)}</b>
              </li>
            ))}
          </ul>
          {secili.adet > EN_COK && <p className="mt-2 text-xs text-white/55">İlk {EN_COK} satır gösteriliyor; dönemi daraltın.</p>}
        </section>
      ) : (
        <>
          <ul className="glass divide-y divide-white/10 rounded-2xl px-4 text-sm sm:hidden">
            {!ara && (
              <li className="flex justify-between gap-4 py-2.5 font-semibold text-white">
                {harita.size} müvekkil <span className="whitespace-nowrap tabular-nums">{tl(genel.TOPLAM)}</span>
              </li>
            )}
            {liste.slice(0, EN_COK).map(([a, o]) => (
              <li key={a} className="py-2.5">
                <div className="flex justify-between gap-4">
                  <Link href={adres({ kim: a })} className="text-[#6db8ff]">
                    {o.ad}
                  </Link>
                  <b className="whitespace-nowrap font-semibold tabular-nums text-white">{tl(o.toplam.TOPLAM)}</b>
                </div>
                {SIRALAR.filter((s) => s.k !== "TOPLAM" && o.toplam[s.k] !== 0).map((s) => (
                  <div key={s.k} className="flex justify-between gap-4 text-xs text-white/60">
                    {s.ad} <span className="whitespace-nowrap tabular-nums">{tl(o.toplam[s.k])}</span>
                  </div>
                ))}
              </li>
            ))}
            {liste.length === 0 && <li className="py-3 text-white/55">Bu dönemde uyan müvekkil yok.</li>}
          </ul>
          <div className="glass hidden overflow-x-auto rounded-2xl sm:block">
            <table data-sutun-ayari="kapali" className="w-full text-left text-sm">
              <thead className="text-white/55">
                <tr>
                  <th className={`${HUCRE} font-medium`}>Müvekkil</th>
                  {SIRALAR.map((s) => (
                    <th key={s.k} aria-sort={sira === s.k ? "descending" : undefined} className={`${SAG} font-medium`}>
                      <Link href={adres({ sira: s.k })} className={sira === s.k ? "text-white" : "hover:text-white"}>
                        {s.ad}
                        {sira === s.k && " ↓"}
                      </Link>
                    </th>
                  ))}
                  <th className={`${SAG} font-medium`}>Son ödeme</th>
                </tr>
              </thead>
              <tbody>
                {!ara && (
                  <tr className="border-t border-white/10 font-semibold text-white">
                    <td className={HUCRE}>{harita.size} müvekkil</td>
                    {SIRALAR.map((s) => (
                      <td key={s.k} className={SAG}>
                        {tl(genel[s.k])}
                      </td>
                    ))}
                    <td />
                  </tr>
                )}
                {liste.slice(0, EN_COK).map(([a, o]) => (
                  <tr key={a} className="border-t border-white/10">
                    <td className={`${HUCRE} min-w-40`}>
                      <Link href={adres({ kim: a })} className="text-[#6db8ff] hover:underline">
                        {o.ad}
                      </Link>
                    </td>
                    {SIRALAR.map((s) => (
                      <td key={s.k} className={`${SAG} ${o.toplam[s.k] === 0 ? "text-white/30" : sira === s.k ? "font-semibold text-white" : "text-white/75"}`}>
                        {o.toplam[s.k] === 0 ? "0" : tl(o.toplam[s.k])}
                      </td>
                    ))}
                    <td className={`${SAG} text-white/60`}>{o.son ? gun(o.son) : ""}</td>
                  </tr>
                ))}
                {liste.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-3 py-3 text-white/55">
                      Bu dönemde uyan müvekkil yok.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-white/55">
            {liste.length > EN_COK && `İlk ${EN_COK} müvekkil gösteriliyor, adla arayın. `}
            {muvekkilsiz.length > 0 && `Müvekkil adı yazılmamış ${muvekkilsiz.length} ödeme (${tl(muvekkilsiz.reduce((t, k) => t + (k.tutar ?? 0), 0))}) burada yok. `}
            “Ayrılmamış”: tabloda parayı müvekkilin mi karşı tarafın mı ödediği anlaşılmıyor.
          </p>
        </>
      )}
    </div>
  );
}

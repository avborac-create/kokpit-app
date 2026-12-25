import Link from "next/link";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { modulErisimiVarMi } from "@/core/auth/modul-izni";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { prisma } from "@/core/db/prisma";
import type { SayfaDurumlari } from "@/modules/tahsilat/lib/esitle";
import { gun, tl } from "../bicim";
import { TahsilatSekmeleri } from "../sekmeler";
import { Kaynaklar } from "./kaynaklar";

export const dynamic = "force-dynamic";
// Büyük Sheet'in ilk aktarımı bir dakikaya yaklaşabilir.
export const maxDuration = 60;

const EN_COK = 300;
const donemAdi = (d: string) => new Date(`${d}-01T00:00:00Z`).toLocaleDateString("tr-TR", { month: "long", year: "numeric", timeZone: "UTC" });
const ISARET: Record<string, { ad: string; sinif: string }> = {
  ISLENDI: { ad: "İşlendi", sinif: "text-[#5fd97a]" },
  ISLENMEDI: { ad: "İşlenmedi", sinif: "text-[#ff9b92]" },
  BOS: { ad: "İşaret yok", sinif: "text-[#f2b04c]" },
  GEREKMEZ: { ad: "Gerekmez", sinif: "text-white/45" },
};
const SECIM = "rounded-md border border-white/20 bg-[#2c2c30] px-3 py-2 text-sm text-white outline-none focus:border-[var(--accent)]";

export default async function TahsilatTablosuSayfasi({ searchParams }: { searchParams: Promise<{ donem?: string; kaynak?: string; ara?: string; isaretsiz?: string }> }) {
  if (!(await modulErisimiVarMi("finans"))) redirect("/kokpit");
  const p = await searchParams;
  const [yetkili, kaynaklar, donemler] = await Promise.all([
    ekonomiDuzenleyebilirMi(),
    prisma.tahsilatKaynagi.findMany({ orderBy: { olusturmaTarihi: "asc" } }),
    prisma.tahsilatTabloSatiri.findMany({ where: { donem: { not: null } }, distinct: ["donem"], select: { donem: true }, orderBy: { donem: "desc" } }),
  ]);
  const aylar = donemler.map((d) => d.donem!);
  const ara = (p.ara ?? "").trim().slice(0, 100);
  const kaynak = kaynaklar.find((k) => k.id === p.kaynak)?.id ?? "";
  const isaretsiz = p.isaretsiz === "1";
  // Arama ve işaretsiz süzgeci bütün aylarda çalışır; aksi halde son ay açılır.
  const donem = p.donem === "tumu" || aylar.includes(p.donem ?? "") ? p.donem! : ara || isaretsiz || kaynak ? "tumu" : (aylar[0] ?? "tumu");

  const icerir = (m: string) => ({ contains: m, mode: "insensitive" as const });
  // Postgres büyük/küçük eşlemesi İ/ı'yı bilmez; Türkçe büyük ve küçük yazımlar ayrıca denenir.
  const bicimler = [...new Set([ara, ara.toLocaleUpperCase("tr-TR"), ara.toLocaleLowerCase("tr-TR")])];
  const where: Prisma.TahsilatTabloSatiriWhereInput = {
    AND: [
      donem === "tumu" ? {} : { donem },
      kaynak ? { kaynakId: kaynak } : {},
      isaretsiz ? { tutar: { not: null }, objekt: { in: ["BOS", "ISLENMEDI"] }, cari: { in: ["BOS", "ISLENMEDI"] } } : {},
      ara ? { OR: bicimler.flatMap((b) => [{ muvekkil: icerir(b) }, { karsiTaraf: icerir(b) }, { odeyen: icerir(b) }, { dosyaNo: icerir(b) }]) } : {},
    ],
  };
  const ADLI: Prisma.TahsilatTabloSatiriWhereInput = { OR: [{ muvekkil: { not: null } }, { karsiTaraf: { not: null } }, { odeyen: { not: null } }] };
  const [satirlar, adet, toplam, adsiz] = await Promise.all([
    prisma.tahsilatTabloSatiri.findMany({ where, orderBy: [{ donem: "desc" }, { sayfa: "asc" }, { satirNo: "desc" }], take: EN_COK }),
    prisma.tahsilatTabloSatiri.count({ where }),
    prisma.tahsilatTabloSatiri.aggregate({ where: { AND: [where, ADLI] }, _sum: { tutar: true } }),
    prisma.tahsilatTabloSatiri.count({ where: { AND: [where, { muvekkil: null, karsiTaraf: null, odeyen: null }] } }),
  ]);
  const kaynakAdi = new Map(kaynaklar.map((k) => [k.id, k]));
  const sadeceYil = (d: string) => d.slice(0, 4);

  return (
    <div className="mx-auto max-w-6xl pt-3">
      <TahsilatSekmeleri secili="tablo" />
      <Kaynaklar
        yetkili={yetkili}
        kaynaklar={kaynaklar.map((k) => ({
          id: k.id,
          ad: k.ad,
          sheetId: k.sheetId,
          aktif: k.aktif,
          sonEsitleme: k.sonEsitleme?.toISOString() ?? null,
          sonHata: k.sonHata,
          satir: Object.values(k.sayfalar as unknown as SayfaDurumlari).reduce((t, s) => t + s.satir, 0),
          uyarilar: Object.entries(k.sayfalar as unknown as SayfaDurumlari).flatMap(([ad, s]) => (s.uyari ? [`${ad}: ${s.uyari}`] : [])),
        }))}
      />
      {kaynaklar.length > 0 && (
        <>
          <form className="mb-3 flex flex-wrap items-center gap-2" role="search">
            <select name="donem" key={donem} defaultValue={donem} aria-label="Dönem" className={SECIM}>
              <option value="tumu">Bütün aylar</option>
              {[...new Set(aylar.map(sadeceYil))].map((y) => (
                <optgroup key={y} label={y}>
                  {aylar.filter((a) => sadeceYil(a) === y).map((a) => (
                    <option key={a} value={a}>
                      {donemAdi(a)}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            {kaynaklar.length > 1 && (
              <select name="kaynak" key={`k${kaynak}`} defaultValue={kaynak} aria-label="Liste" className={SECIM}>
                <option value="">Bütün listeler</option>
                {kaynaklar.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.ad}
                  </option>
                ))}
              </select>
            )}
            <input name="ara" type="search" defaultValue={ara} placeholder="Ad ya da dosya no" aria-label="Ad ya da dosya no ara" className={`${SECIM} min-w-0 flex-1 basis-44`} />
            <label className="flex items-center gap-2 text-sm text-white/75">
              <input type="checkbox" name="isaretsiz" value="1" defaultChecked={isaretsiz} />
              Ne Objekt&apos;e ne cariye işlenmiş
            </label>
            <button className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[#0b1d36]">Göster</button>
          </form>
          <p className="mb-2 text-sm text-white/70">
            {adet} satır · toplam <b className="tabular-nums text-white">{tl(Number(toplam._sum.tutar ?? 0))}</b>
            {adsiz > 0 && ` · ${adsiz} satırda hiçbir ad yok, toplama katılmadı`}
            {adet > EN_COK && ` · ilk ${EN_COK} satır gösteriliyor, aramayı daraltın`}
          </p>
          <ul className="glass divide-y divide-white/10 rounded-2xl px-4">
            {satirlar.length === 0 && <li className="py-3 text-sm text-white/50">Bu süzgece uyan satır yok.</li>}
            {satirlar.map((s) => {
              const k = kaynakAdi.get(s.kaynakId);
              return (
                <li key={s.id} className="py-2.5 text-sm">
                  <div className="grid gap-x-4 gap-y-1 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1.5fr)_minmax(0,1fr)]">
                    <div className="min-w-0 break-words">
                      <div className="flex justify-between gap-3">
                        <b className="font-medium text-white">{s.muvekkil ?? s.odeyen ?? s.karsiTaraf ?? "Ad yok"}</b>
                        <b className="whitespace-nowrap tabular-nums text-white">{s.tutar === null ? "Tutar yok" : tl(Number(s.tutar))}</b>
                      </div>
                      <span className="text-xs text-white/55">
                        {[s.tarih ? gun(s.tarih.toISOString().slice(0, 10)) : `${s.sayfa}, tarih yok`, s.kanal, k?.tur === "SIGORTA" ? "Sigorta" : null].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                    <div className="min-w-0 break-words text-xs text-white/70">
                      {[s.muvekkil ? s.karsiTaraf : null, s.muvekkil || s.karsiTaraf ? s.odeyen : null].filter(Boolean).join(" · ")}
                      {s.dosyaNo && <span className="block text-white/55">{s.dosyaNo}</span>}
                      {s.tur && <span className="block text-white/55">{s.tur}</span>}
                    </div>
                    <div className="flex flex-wrap items-start gap-x-4 text-xs md:justify-end">
                      {(["objekt", "cari"] as const).map(
                        (a) =>
                          s[a] && (
                            <span key={a} className="whitespace-nowrap text-white/55">
                              {a === "objekt" ? "Objekt" : "Cari"}: <span className={ISARET[s[a]!]?.sinif}>{ISARET[s[a]!]?.ad}</span>
                            </span>
                          ),
                      )}
                    </div>
                  </div>
                  <details className="mt-0.5 text-xs text-white/60">
                    <summary className="w-fit cursor-pointer text-white/45">Bütün sütunlar</summary>
                    <dl className="mt-1 grid gap-x-6 gap-y-0.5 sm:grid-cols-2">
                      {(s.alanlar as [string, string][]).map(([ad, deger], i) => (
                        <div key={i} className="flex justify-between gap-3 border-b border-white/5 py-0.5">
                          <dt className="text-white/45">{ad === '"' ? "Ödeme türü" : ad}</dt>
                          <dd className="min-w-0 break-words text-right text-white/80">{deger}</dd>
                        </div>
                      ))}
                    </dl>
                    {k && (
                      <a href={`https://docs.google.com/spreadsheets/d/${k.sheetId}/edit`} target="_blank" rel="noreferrer" className="text-[#6db8ff] hover:underline">
                        Sheet&apos;i aç: {s.sayfa}, {s.satirNo}. satır
                      </a>
                    )}
                  </details>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-white/45">
            Bu tablo Google Sheets&apos;ten okunur; düzeltmeyi Sheet&apos;te yapın. Cari hesaplara işlemez. Yeni banka listesi için{" "}
            <Link href="/kokpit/finans/tahsilat-yonetimi" className="text-[#6db8ff] hover:underline">
              Gelen Paralar
            </Link>
            .
          </p>
        </>
      )}
    </div>
  );
}

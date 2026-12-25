import Link from "next/link";
import { redirect } from "next/navigation";
import { modulErisimiVarMi } from "@/core/auth/modul-izni";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { prisma } from "@/core/db/prisma";
import type { SayfaDurumlari } from "@/modules/tahsilat/lib/esitle";
import { adiVarMi, tahsilatKayitlari, type Mecra } from "@/modules/tahsilat/lib/kayitlar";
import { sade } from "@/modules/tahsilat/lib/oku";
import { SatirDuzelt } from "../../kasa/kasa-formlari";
import { gun, tl } from "../bicim";
import { TahsilatSekmeleri } from "../sekmeler";
import { Kaynaklar } from "./kaynaklar";

const EN_COK = 300;
const donemAdi = (d: string) => new Date(`${d}-01T00:00:00Z`).toLocaleDateString("tr-TR", { month: "long", year: "numeric", timeZone: "UTC" });
const ISARET: Record<string, { ad: string; sinif: string }> = {
  ISLENDI: { ad: "İşlendi", sinif: "text-[#5fd97a]" },
  ISLENMEDI: { ad: "İşlenmedi", sinif: "text-[#ff9b92]" },
  BOS: { ad: "İşaret yok", sinif: "text-[#f2b04c]" },
  GEREKMEZ: { ad: "Gerekmez", sinif: "text-white/45" },
};
const SECIM = "rounded-md border border-white/20 bg-[#2c2c30] px-3 py-2 text-sm text-white outline-none focus:border-[var(--accent)]";

const MECRALAR: { k: "" | Mecra; ad: string }[] = [
  { k: "", ad: "Hepsi" },
  { k: "BANKA", ad: "Banka" },
  { k: "NAKIT", ad: "Nakit" },
  { k: "BELIRSIZ", ad: "Yazılmamış" },
];

export type TabloSorgusu = { donem?: string; ara?: string; isaretsiz?: string; mecra?: string };

// Genel ve Sigorta tabloları aynı ekrandır; yalnız gösterdikleri liste farklıdır.
export async function TabloEkrani({ liste, p }: { liste: "GENEL" | "SIGORTA"; p: TabloSorgusu }) {
  if (!(await modulErisimiVarMi("finans"))) redirect("/kokpit");
  const [yetkili, kaynaklar, hepsi] = await Promise.all([ekonomiDuzenleyebilirMi(), prisma.tahsilatKaynagi.findMany({ where: { tur: liste === "SIGORTA" ? "SIGORTA" : { not: "SIGORTA" } }, orderBy: { olusturmaTarihi: "asc" } }), tahsilatKayitlari()]);
  const tum = hepsi.filter((k) => k.liste === liste);
  const aylar = [...new Set(tum.map((k) => k.donem).filter((d): d is string => !!d))].sort().reverse();
  const ara = (p.ara ?? "").trim().slice(0, 100);
  const isaretsiz = p.isaretsiz === "1";
  const mecra = MECRALAR.find((m) => m.k === p.mecra)?.k ?? "";
  // Arama ve işaretsiz süzgeci bütün aylarda çalışır; aksi halde son ay açılır. Sigorta listesi kısa, hepsi görünür.
  const donem = p.donem === "tumu" || aylar.includes(p.donem ?? "") ? p.donem! : ara || isaretsiz || liste === "SIGORTA" ? "tumu" : (aylar[0] ?? "tumu");

  const aranan = sade(ara);
  const acikKalan = (d: string | null) => d === "BOS" || d === "ISLENMEDI";
  const donemdeki = tum.filter(
    (k) =>
      (donem === "tumu" || k.donem === donem) &&
      (!isaretsiz || (k.tutar !== null && acikKalan(k.cari) && (k.kaynak === "KOKPIT" || acikKalan(k.objekt)))) &&
      (!aranan || [k.muvekkil, k.karsiTaraf, k.odeyen, k.dosyaNo].some((x) => sade(x).includes(aranan))),
  );
  const suzulen = donemdeki.filter((k) => !mecra || k.mecra === mecra);
  const topla = (l: typeof tum) => l.reduce((t, k) => t + (adiVarMi(k) ? Math.round((k.tutar ?? 0) * 100) : 0), 0) / 100;
  const adet = suzulen.length;
  const adsiz = suzulen.filter((k) => !adiVarMi(k)).length;
  const satirlar = suzulen.slice(0, EN_COK);
  const alanlar = new Map(
    (await prisma.tahsilatTabloSatiri.findMany({ where: { id: { in: satirlar.filter((k) => k.kaynak === "SHEET").map((k) => k.id.slice(2)) } }, select: { id: true, alanlar: true, kaynak: { select: { sheetId: true } } } })).map((x) => [`s:${x.id}`, x]),
  );
  const sadeceYil = (d: string) => d.slice(0, 4);
  const adres = (m: string) => `?${new URLSearchParams({ donem, ...(ara ? { ara } : {}), ...(isaretsiz ? { isaretsiz: "1" } : {}), ...(m ? { mecra: m } : {}) })}`;

  return (
    <div className="mx-auto max-w-6xl pt-3">
      <TahsilatSekmeleri secili={liste === "SIGORTA" ? "sigorta" : "tablo"} />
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
      {(kaynaklar.length > 0 || tum.length > 0) && (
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
            {mecra && <input type="hidden" name="mecra" value={mecra} />}
            <input name="ara" type="search" defaultValue={ara} placeholder="Ad ya da dosya no" aria-label="Ad ya da dosya no ara" className={`${SECIM} min-w-0 flex-1 basis-44`} />
            <label className="flex items-center gap-2 text-sm text-white/75">
              <input type="checkbox" name="isaretsiz" value="1" defaultChecked={isaretsiz} />
              Ne Objekt&apos;e ne cariye işlenmiş
            </label>
            <button className="rounded-full bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[#0b1d36]">Göster</button>
          </form>
          <nav aria-label="Paranın geldiği yer" className="mb-3 flex flex-wrap gap-2">
            {MECRALAR.map((m) => {
              const l = m.k ? donemdeki.filter((k) => k.mecra === m.k) : donemdeki;
              if (m.k === "BELIRSIZ" && l.length === 0) return null;
              return (
                <Link key={m.k} href={adres(m.k)} aria-current={mecra === m.k ? "true" : undefined} className={`rounded-xl border px-3 py-1.5 text-sm ${mecra === m.k ? "border-[var(--accent)] bg-[var(--accent)]/20 text-white" : "border-white/15 text-white/70 hover:bg-white/10"}`}>
                  {m.ad} <b className="ml-1 whitespace-nowrap font-semibold tabular-nums">{tl(topla(l))}</b>
                </Link>
              );
            })}
          </nav>
          <p className="mb-2 text-sm text-white/70">
            {adet} satır
            {adsiz > 0 && ` · ${adsiz} satırda hiçbir ad yok, toplama katılmadı`}
            {adet > EN_COK && ` · ilk ${EN_COK} satır gösteriliyor, aramayı daraltın`}
          </p>
          <ul className="glass divide-y divide-white/10 rounded-2xl px-4">
            {satirlar.length === 0 && <li className="py-3 text-sm text-white/50">Bu süzgece uyan satır yok.</li>}
            {satirlar.map((s) => {
              const detay = alanlar.get(s.id);
              return (
                <li key={s.id} className="py-2.5 text-sm">
                  <div className="grid gap-x-4 gap-y-1 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1.5fr)_minmax(0,1fr)]">
                    <div className="min-w-0 break-words">
                      <div className="flex justify-between gap-3">
                        <b className="font-medium text-white">{s.muvekkil ?? s.odeyen ?? s.karsiTaraf ?? "Ad yok"}</b>
                        <b className="whitespace-nowrap tabular-nums text-white">{s.tutar === null ? "Tutar yok" : tl(s.tutar)}</b>
                      </div>
                      <span className="text-xs text-white/55">
                        {[s.tarih ? gun(s.tarih) : `${s.sayfa}, tarih yok`, s.kanal ?? (s.mecra === "BELIRSIZ" ? "nereye geldiği yazılmamış" : null), s.kaynak === "KOKPIT" ? "Kokpit'e girildi" : s.kokpitteDe ? "Kokpit'te de kayıtlı" : null].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                    <div className="min-w-0 break-words text-xs text-white/70">
                      {[s.muvekkil ? s.karsiTaraf : null, s.muvekkil || s.karsiTaraf ? s.odeyen : null].filter(Boolean).join(" · ")}
                      {s.dosyaNo && <span className="block text-white/55">{s.dosyaNo}</span>}
                      {s.odemeTuru && <span className="block text-white/55">{s.odemeTuru}</span>}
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
                  {yetkili && s.elle && <SatirDuzelt id={s.id.slice(2)} hesapId={s.elle.hesapId} tahsilat={{ tarih: s.tarih!, tutar: s.tutar!, gonderen: s.odeyen === s.elle.aciklama ? "" : (s.odeyen ?? ""), aciklama: s.elle.aciklama ?? "" }} />}
                  {detay && (
                  <details className="mt-0.5 text-xs text-white/60">
                    <summary className="w-fit cursor-pointer text-white/45">Bütün sütunlar</summary>
                    <dl className="mt-1 grid gap-x-6 gap-y-0.5 sm:grid-cols-2">
                      {(detay.alanlar as [string, string][]).map(([ad, deger], i) => (
                        <div key={i} className="flex justify-between gap-3 border-b border-white/5 py-0.5">
                          <dt className="text-white/45">{ad === '"' ? "Ödeme türü" : ad}</dt>
                          <dd className="min-w-0 break-words text-right text-white/80">{deger}</dd>
                        </div>
                      ))}
                    </dl>
                      <a href={`https://docs.google.com/spreadsheets/d/${detay.kaynak.sheetId}/edit`} target="_blank" rel="noreferrer" className="text-[#6db8ff] hover:underline">
                        Sheet&apos;i aç: {s.sayfa}, {s.satirNo}. satır
                      </a>
                  </details>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="mt-3 text-xs text-white/45">
            Google Sheets&apos;ten gelen satırı Sheet&apos;te düzeltin; Kokpit&apos;e girilen satır burada düzelir. Yeni banka listesi ya da elle giriş için{" "}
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

import { redirect } from "next/navigation";
import { modulErisimiVarMi } from "@/core/auth/modul-izni";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { prisma } from "@/core/db/prisma";
import type { SayfaDurumlari } from "@/modules/tahsilat/lib/esitle";
import { tahsilatKayitlari, type Kayit } from "@/modules/tahsilat/lib/kayitlar";
import { sade } from "@/modules/tahsilat/lib/oku";
import type { Kimlik } from "@/modules/tahsilat/lib/satir-eslestir";
import { cekirdekBaslikMi } from "@/modules/tahsilat/lib/sheet-oku";
import { basliklariEsle, CEKIRDEK, digerMi, sheetDegeri, sutunBul, type Deger } from "@/modules/tahsilat/lib/tablo-sutunlari";
import { TahsilatSekmeleri } from "../sekmeler";
import { ExcelTablo } from "./excel-tablo";
import { Kaynaklar } from "./kaynaklar";
import { sayiYaz, type GridSatir } from "./motor";

export type TabloSorgusu = { donem?: string; ara?: string };
// Bütün ayların açıldığı ekranda, her yıl değişen ek sütunlar gösterilmez; ay seçilince görünür.
const EK_SUTUN_SINIRI = 600;

function secenekleriTopla(kayitlar: Kayit[], k: "kanal" | "odemeTuru"): string[] {
  const m = new Map<string, Map<string, number>>();
  for (const x of kayitlar) {
    const v = x[k];
    if (!v) continue;
    const g = m.get(sade(v)) ?? new Map<string, number>();
    g.set(v, (g.get(v) ?? 0) + 1);
    m.set(sade(v), g);
  }
  return [...m.values()]
    .map((g) => ({ ad: [...g].sort((a, b) => b[1] - a[1])[0][0], n: [...g.values()].reduce((a, b) => a + b, 0) }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 60)
    .map((x) => x.ad);
}

// Genel ve Sigorta tabloları aynı ekrandır; yalnız gösterdikleri liste farklıdır.
export async function TabloEkrani({ liste, p }: { liste: "GENEL" | "SIGORTA"; p: TabloSorgusu }) {
  if (!(await modulErisimiVarMi("finans"))) redirect("/kokpit");
  const simdi = new Date();
  const uretim = simdi.getTime();
  const [yetkili, kaynaklar, hepsi, duzeltmeler] = await Promise.all([
    ekonomiDuzenleyebilirMi(),
    prisma.tahsilatKaynagi.findMany({ where: { tur: liste === "SIGORTA" ? "SIGORTA" : { not: "SIGORTA" } }, orderBy: { olusturmaTarihi: "asc" } }),
    tahsilatKayitlari(),
    prisma.tahsilatSatirDuzeltmesi.findMany({ where: { liste, OR: [{ kaldirilma: { not: null } }, { kayitId: { startsWith: "s:" } }] }, omit: { gecmis: true }, orderBy: { guncelleme: "desc" } }),
  ]);
  const tum = hepsi.filter((k) => k.liste === liste);
  const buAy = simdi.toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" }).slice(0, 7);
  const dolu = [...new Set(tum.map((k) => k.donem).filter((d): d is string => !!d))].sort().reverse();
  const aylar = [...new Set([...dolu, buAy])].sort().reverse();
  const ara = (p.ara ?? "").trim().slice(0, 100);
  // Sigorta listesi kısa, hepsi birden görünür.
  const donem = p.donem === "tumu" || aylar.includes(p.donem ?? "") ? p.donem! : ara || liste === "SIGORTA" ? "tumu" : (dolu[0] ?? buAy);

  // Excel sırası: Sheet satırları kendi sırasında, sonra Kokpit'e girilenler, en sonda tabloda eklenenler.
  const yer = (k: Kayit) => (k.kaynak === "KOKPIT" ? 1 : k.id.startsWith("y:") ? 2 : 0);
  const gorunen = tum
    .filter((k) => donem === "tumu" || k.donem === donem)
    .sort((a, b) => (b.donem ?? "").localeCompare(a.donem ?? "") || yer(a) - yer(b) || (a.sayfa ?? "").localeCompare(b.sayfa ?? "") || a.satirNo - b.satirNo || a.sira - b.sira);
  const alanlar = new Map(
    (
      await prisma.tahsilatTabloSatiri.findMany({
        where: { kaynakId: { in: kaynaklar.map((k) => k.id) }, ...(donem === "tumu" ? {} : { donem }) },
        select: { id: true, sayfa: true, kaynakId: true, alanlar: true },
      })
    ).map((x) => [`s:${x.id}`, { sayfa: `${x.kaynakId}/${x.sayfa}`, alanlar: x.alanlar as [string, string][] }]),
  );
  const sayfaBasliklari = new Map<string, Set<string>>();
  for (const x of alanlar.values()) {
    const b = sayfaBasliklari.get(x.sayfa) ?? new Set<string>();
    x.alanlar.forEach(([ad]) => b.add(ad));
    sayfaBasliklari.set(x.sayfa, b);
  }
  const esleme = new Map([...sayfaBasliklari].map(([sayfa, b]) => [sayfa, basliklariEsle(b, cekirdekBaslikMi)]));
  const ekSutun = gorunen.length <= EK_SUTUN_SINIRI;
  const diger = new Set<string>();
  const satirlar = gorunen.map((k): GridSatir => {
    const v: Record<string, Deger> = {};
    const a: Record<string, Deger> = {};
    for (const c of CEKIRDEK) {
      const d = k[c as keyof Kayit] as Deger | null;
      if (d !== null) v[c] = d === "BOS" ? "" : d;
      if (k.asil && c in k.asil) a[c] = k.asil[c] === "BOS" ? "" : (k.asil[c] ?? "");
    }
    const s = alanlar.get(k.id);
    if (s) {
      const m = esleme.get(s.sayfa)!;
      for (const [ad, ham] of s.alanlar) {
        const c = m.get(ad);
        if (!c || (digerMi(c) && !ekSutun)) continue;
        if (digerMi(c)) diger.add(c);
        v[c] = sheetDegeri(sutunBul(c)!, ham);
      }
    }
    for (const [c, d] of Object.entries(k.duz ?? {})) {
      if (CEKIRDEK.includes(c) || (digerMi(c) && !ekSutun)) continue;
      if (digerMi(c)) diger.add(c);
      if (!k.id.startsWith("y:")) a[c] = v[c] ?? "";
      v[c] = d;
    }
    const kokpit = k.kaynak === "KOKPIT";
    return {
      id: k.id,
      v,
      a,
      t: kokpit ? "K" : k.id.startsWith("y:") ? "Y" : "S",
      donem: k.donem,
      yer: kokpit ? "Kokpit'e girilen gelen para" : k.id.startsWith("y:") ? "Kokpit'te eklenen satır" : `Sheet: ${k.sayfa}, ${k.satirNo}. satır${k.kokpitteDe ? ", Kokpit'te de kayıtlı" : ""}`,
      bagli: k.bagli,
      cift: k.cift,
      mecra: k.mecra,
      kilit: kokpit ? CEKIRDEK.filter((c) => c === "tutar" || c === "tarih" || c === "cari" || (k[c as keyof Kayit] !== null && !(k.asil && c in k.asil))) : [],
    };
  });

  // Açılır listeler son bir yılda kullanılan değerlerden oluşur; eski yılların farklı yazımları listeyi kalabalıklaştırmaz.
  const birYilOnce = `${Number(buAy.slice(0, 4)) - 1}${buAy.slice(4)}`;
  const guncel = hepsi.filter((k) => (k.donem ?? "") >= birYilOnce);
  const sheetSatirlari = new Set((await prisma.tahsilatTabloSatiri.findMany({ where: { id: { in: duzeltmeler.filter((d) => d.kayitId.startsWith("s:")).map((d) => d.kayitId.slice(2)) } }, select: { id: true } })).map((x) => `s:${x.id}`));
  const ozet = (d: (typeof duzeltmeler)[number]) => {
    const k = { ...((d.kimlik as unknown as Kimlik) ?? {}), ...(d.alanlar as Partial<Kimlik>) };
    return [k.muvekkil || k.odeyen || k.karsiTaraf || "Adsız satır", typeof k.tutar === "number" ? `${sayiYaz(k.tutar)} TL` : null, d.sayfa ?? d.donem].filter(Boolean).join(", ");
  };

  return (
    <div className="pt-3">
      <TahsilatSekmeleri secili={liste === "SIGORTA" ? "sigorta" : "tablo"} />
      <ExcelTablo
        key={`${liste}-${donem}-${ara}`}
        satirlar={satirlar}
        diger={[...diger]}
        liste={liste}
        donem={donem}
        yeniDonem={donem === "tumu" ? buAy : donem}
        aylar={aylar}
        yetkili={yetkili}
        sec={{ kanal: secenekleriTopla(guncel, "kanal"), odemeTuru: secenekleriTopla(guncel, "odemeTuru") }}
        uretim={uretim}
        ara={ara}
        kaldirilan={duzeltmeler.filter((d) => d.kaldirilma && (!d.kayitId.startsWith("s:") || sheetSatirlari.has(d.kayitId))).map((d) => ({ id: d.kayitId, ad: ozet(d) }))}
        eslesmeyen={duzeltmeler.filter((d) => d.kayitId.startsWith("s:") && !d.kaldirilma && !sheetSatirlari.has(d.kayitId) && Object.keys(d.alanlar as object).length > 0).map((d) => ({ id: d.id, ad: ozet(d), hucreler: Object.entries(d.alanlar as Record<string, Deger>) }))}
        sheetHatasi={kaynaklar.some((k) => k.aktif && k.sonHata)}
      >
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
      </ExcelTablo>
    </div>
  );
}

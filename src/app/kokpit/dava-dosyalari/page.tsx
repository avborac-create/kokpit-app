import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { davaDosyalariniListele, vekilAdaylariniGetir } from "@/modules/dava-dosyasi/lib/queries";
import { secenekleriGetir } from "@/core/secenek/secenek-service";
import { Dugme } from "@/core/ui/button";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { tabloSutunDuzeniniGetir } from "@/core/tablo-duzeni/queries";
import {
  DAVA_DOSYALARI_SUTUN_ETIKETLERI,
  DAVA_DOSYALARI_VARSAYILAN_SUTUN_SIRASI,
  DAVA_DOSYALARI_GIZLENEMEZ_SUTUNLAR,
} from "@/core/tablo-duzeni/dava-dosyalari-sutunlari";
import { etiketleriGetir } from "@/core/arayuz-etiketi/queries";
import { SutunDuzeniPaneli } from "@/core/tablo-duzeni/sutun-duzeni-paneli";
import type { TabloSutunSatiri } from "@/core/tablo-duzeni/tablo-sutun-listesi";
import { musteriGetir } from "@/modules/musteri/lib/queries";
import { DosyalarTablosu } from "./dosyalar-tablosu";
import { DosyalarTelefonListesi } from "./dosyalar-telefon-listesi";
import { FiltreKaydedici } from "./filtre-kaydedici";
import { DosyaFiltre } from "./dosya-filtre";
import { catiSecenekleri } from "@/modules/cati-kavram/queries";
import { DOSYA_FILTRE_COOKIE } from "./filtre-sabitleri";

export default async function DavaDosyalariSayfasi({
  searchParams,
}: {
  searchParams: Promise<{ arama?: string; durum?: string; musteri?: string; temizle?: string; cmk?: string; grup?: string; cati?: string }>;
}) {
  const params = await searchParams;

  // Kullanici kendisi temizlemedikce kayitli filtre geri gelir (bkz.
  // filtre-kaydedici.tsx). URL'de hic filtre/temizle yoksa kayitli olana gider.
  // Bos gonderilen form (?arama=&durum=) de "kullanici filtreyi kaldirdi"
  // anlamina gelir - deger bos olsa bile anahtarin varligi sayilir.
  const urldeFiltreVar = [params.arama, params.durum, params.musteri, params.temizle, params.cmk, params.grup, params.cati].some((d) => d !== undefined);
  if (!urldeFiltreVar) {
    const kayitli = (await cookies()).get(DOSYA_FILTRE_COOKIE)?.value;
    if (kayitli) redirect(`/kokpit/dava-dosyalari?${decodeURIComponent(kayitli)}`);
  }
  // CMK ayri tutulur; ama arama yazilinca ya da muvekkil suzgeci varken kaybolmasin.
  const cmkDahil = params.cmk === "1" || Boolean(params.arama?.trim()) || Boolean(params.musteri) || Boolean(params.cati);
  const [avukatlar, dosyalar, durumlar, kullanici, sutunDuzeni, filtreMusteri, etiketDegisiklikleri, sifatlar, asamalar] = await Promise.all([
    vekilAdaylariniGetir(),
    davaDosyalariniListele({ arama: params.arama, durumKod: params.durum, musteriId: params.musteri, kisiGrubu: params.grup === "1", catiId: params.cati, cmkDahil: cmkDahil }),
    secenekleriGetir("dava_dosyasi_durumu"),
    mevcutKullanici(),
    tabloSutunDuzeniniGetir("dava-dosyalari"),
    params.musteri ? musteriGetir(params.musteri) : null,
    etiketleriGetir(),
    secenekleriGetir("muvekkil_sifati"),
    secenekleriGetir("dosya_durum_kodu"),
  ]);
  const catilar = await catiSecenekleri();
  // Yonetici basliga tiklayip adini degistirebilir (bkz. dosyalar-tablosu.tsx); degisiklikler arayuz_etiketleri'nde durur.
  const sutunEtiketleri = Object.fromEntries(
    Object.entries(DAVA_DOSYALARI_SUTUN_ETIKETLERI).map(([a, v]) => [a, etiketDegisiklikleri[`tablo.dava-dosyalari.sutun.${a}`] ?? v]),
  );
  const silmeYetkisiVar = Boolean(kullanici && silebilirMi(kullanici.rol));

  // Admin panelinde henüz seed edilmemiş/eksik bir sütun varsa (ör. yeni
  // deploy sonrası seed henüz koşmadıysa) varsayılan sıraya düşülür - tablo
  // hiçbir zaman bir sütunu sessizce kaybetmez.
  const kayitliSutunlar = sutunDuzeni.map((s) => s.sutunAnahtari);
  // Sonradan eklenen sütunlar (ör. Büro No) seed koşana kadar DB'de satır
  // olarak bulunmaz - eksik olanlar varsayılan konumlarına eklenir.
  // Eksik sütun, varsayılan sıradaki öncülünün hemen sağına konur (ör. Dosya Tipi, Dosya No'nun yanına).
  const sutunSirasi: string[] = [...kayitliSutunlar];
  if (sutunDuzeni.length === 0) sutunSirasi.push(...DAVA_DOSYALARI_VARSAYILAN_SUTUN_SIRASI);
  else {
    DAVA_DOSYALARI_VARSAYILAN_SUTUN_SIRASI.forEach((a, i) => {
      if (sutunSirasi.includes(a)) return;
      // "Sıfat" her zaman Müvekkil sütununun hemen soluna konur.
      if (a === "sifat" && sutunSirasi.includes("muvekkiller")) {
        sutunSirasi.splice(sutunSirasi.indexOf("muvekkiller"), 0, a);
        return;
      }
      const oncul = i > 0 ? sutunSirasi.indexOf(DAVA_DOSYALARI_VARSAYILAN_SUTUN_SIRASI[i - 1]) : -1;
      sutunSirasi.splice(oncul >= 0 ? oncul + 1 : sutunSirasi.length, 0, a);
    });
  }
  const gizliSutunlar = new Set(sutunDuzeni.filter((s) => s.gizliMi).map((s) => s.sutunAnahtari));
  const gorunurSutunlar = sutunSirasi.filter(
    (anahtar) => DAVA_DOSYALARI_SUTUN_ETIKETLERI[anahtar] && !gizliSutunlar.has(anahtar),
  );

  const sutunPaneliOgeleri: TabloSutunSatiri[] = sutunSirasi
    .filter((anahtar) => DAVA_DOSYALARI_SUTUN_ETIKETLERI[anahtar])
    .map((anahtar) => ({
      anahtar,
      etiket: sutunEtiketleri[anahtar] ?? anahtar,
      gizliMi: gizliSutunlar.has(anahtar),
      gizlenebilirMi: !DAVA_DOSYALARI_GIZLENEMEZ_SUTUNLAR.includes(anahtar),
    }));

  return (
    <div className="pt-3">
      <FiltreKaydedici />
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight text-white md:text-2xl md:font-semibold">Dosyalar</h1>
        <div className="flex items-center gap-2">
          {silmeYetkisiVar && (
            <span className="max-md:hidden">
              <SutunDuzeniPaneli tabloAnahtari="dava-dosyalari" ogeler={sutunPaneliOgeleri} />
            </span>
          )}
          {kullanici?.rol === "YONETICI" && (
            <Link
              href="/kokpit/dava-dosyalari/kume-gocu"
              className="whitespace-nowrap rounded-full border border-amber-400/50 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-400/10 max-md:hidden"
            >
              Küme geçişi
            </Link>
          )}
          <Link href={`/kokpit/dava-dosyalari/yeni${params.musteri ? `?musteriId=${params.musteri}` : ""}`}>
            <Dugme className="whitespace-nowrap max-md:!h-11 max-md:!rounded-full max-md:!px-5">+ Yeni Dosya</Dugme>
          </Link>
        </div>
      </div>

      {filtreMusteri && (
        <div className="glass mb-4 flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 text-sm">
          <span className="text-white/55">Müvekkil:</span>
          <Link
            href={`/kokpit/musteriler/${filtreMusteri.id}`}
            className="font-medium text-white hover:text-[#6db8ff] hover:underline"
          >
            {filtreMusteri.adSoyadUnvan}
          </Link>
          <Link
            href={`/kokpit/finans/musteri-iliskileri/${filtreMusteri.id}/cari-hesap?sayfa=genel&alt=ozet`}
            className="rounded-full border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-white hover:bg-[var(--accent)]/30"
          >
            Müvekkil Ekonomisi
          </Link>
          {params.musteri && (
            <Link
              href={`/kokpit/dava-dosyalari?musteri=${params.musteri}${params.grup === "1" ? "" : "&grup=1"}`}
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${params.grup === "1" ? "border-[var(--accent)] bg-[var(--accent)]/30 text-white" : "border-white/20 text-white/70 hover:text-white"}`}
              title="Kişiye bağlı şirketlerin ve dosyada ilgili kişi olarak geçtiği dosyaların hepsini göster"
            >
              👤 {filtreMusteri.adSoyadUnvan} ve şirketleri {params.grup === "1" ? "✓" : ""}
            </Link>
          )}
          <Link href="/kokpit/dava-dosyalari?temizle=1" className="ml-auto text-white/50 hover:text-white">
            Filtreyi kaldır ✕
          </Link>
        </div>
      )}

      <DosyaFiltre
        arama={params.arama ?? ""}
        durum={params.durum ?? ""}
        musteri={params.musteri}
        grup={params.grup === "1"}
        cati={params.cati ?? ""}
        catilar={catilar}
        cmk={params.cmk === "1"}
        durumlar={durumlar.map((d) => ({ id: d.id, kod: d.kod, etiket: d.etiket }))}
      />

      <DosyalarTelefonListesi dosyalar={dosyalar} />
      <div className="max-md:hidden">
      <DosyalarTablosu
        dosyalar={dosyalar}
        gorunurSutunlar={gorunurSutunlar}
        sutunEtiketleri={sutunEtiketleri}
        varsayilanEtiketler={DAVA_DOSYALARI_SUTUN_ETIKETLERI}
        etiketDuzenlenebilir={silmeYetkisiVar}
        silmeYetkisiVar={silmeYetkisiVar}
        durumlar={durumlar.map((d) => ({ id: d.id, etiket: d.etiket }))}
        asamalar={asamalar.filter((a) => !a.kod.startsWith("yeni_esas")).map((a) => ({ id: a.id, etiket: a.etiket }))}
        avukatlar={avukatlar.map((a) => ({ id: a.id, adSoyad: a.adSoyad }))}
        sifatlar={sifatlar.map((s) => ({ id: s.id, etiket: s.etiket }))}
      />
      </div>
    </div>
  );
}

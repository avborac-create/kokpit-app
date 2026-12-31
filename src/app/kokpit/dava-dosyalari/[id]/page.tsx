import Link from "next/link";
import { IlgiliKisilerKarti } from "@/modules/kisi-sirket/ilgili-kisiler-karti";
import { sorusturmaMi, dosyaNoEtiketi, talimatKaynagi } from "@/modules/dava-dosyasi/lib/dosya-kimligi";
import { muvekkilSifatiMetni } from "@/modules/dava-dosyasi/lib/muvekkil-sifati";
import { KunyeSeridi } from "@/core/ui/kunye-seridi";
import { MobilSabitBaslik } from "@/core/ui/mobil-sabit-baslik";
import { notFound } from "next/navigation";
import { davaDosyasiGetir, kumeyeEklenebilirDosyalar, kumeKurmaVerisi, anaDosyaAdaylariniGetir, vekilAdaylariniGetir, calisilanAvukatlariGetir } from "@/modules/dava-dosyasi/lib/queries";
import { dosyaAlanlariniGuncelle } from "@/modules/dava-dosyasi/lib/actions";
import { DurusmaHizliGiris } from "@/modules/dava-dosyasi/components/durusma-hizli-giris";
import { DavaDosyasiSilmeButonu } from "@/modules/dava-dosyasi/components/dava-dosyasi-silme-butonu";
import { EkonomiPaneli } from "@/modules/dava-dosyasi/components/ekonomi/ekonomi-paneli";
import { kapsamOzeti } from "@/modules/dava-dosyasi/lib/cari-sistem";
import { secenekleriGetir, secenekleriVarsayilanla } from "@/core/secenek/secenek-service";
import { CMKDurumSecici } from "@/modules/cmk-dosyalari/components/cmk-durum-secici";
import { DosyaBilgileriKabugu } from "@/modules/dava-dosyasi/components/dosya-bilgileri-kabugu";
import { KumeKarti, KumesizKart } from "@/modules/dava-dosyasi/components/kume-karti";
import { torbaKumeMi } from "@/modules/dava-dosyasi/lib/kume-torba";
import { AsamaRenkAyari } from "@/modules/dava-dosyasi/components/asama-renk-ayari";
import { tarihDegeriYaz, tarihSaatYaz } from "@/modules/dava-dosyasi/lib/tarih-yazimi";
import { HarcamaBelgeleri } from "@/modules/dava-dosyasi/components/harcama-belgeleri";
import { UyapOkuyucu } from "@/modules/dava-dosyasi/components/uyap-okuyucu";
import { KapakYerlesimi } from "@/modules/dava-dosyasi/components/kapak-yerlesimi";
import { kapakYerlesimiGetir } from "@/modules/dava-dosyasi/lib/kapak-yerlesim-actions";
import { VitrinListesi } from "@/modules/dava-dosyasi/components/vitrin-listesi";
import { secenekDizisi } from "@/modules/dava-dosyasi/lib/genel-secenek";
import { GenelOzelPaneller, type OzelPanel } from "@/modules/dava-dosyasi/components/genel-ozel-paneller";
import { DavaDosyasiSekmeleri } from "@/modules/dava-dosyasi/components/dava-dosyasi-sekmeleri";
import { BakiyeUyariOzeti } from "@/modules/dava-dosyasi/components/bakiye-uyari-ozeti";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { YildizDugmesi } from "@/core/hizli-dosya/yildiz-dugmesi";
import { dosyaCantaListeleri } from "@/core/hizli-dosya/queries";
import { silebilirMi } from "@/core/auth/yetki";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { davaDegeriToplamlari, toplamlariYaz, degerEtiketleri, ekstralariAyikla } from "@/modules/dava-dosyasi/lib/dava-degeri";
import { KALEM_ONERILERI, KALEM_TURLERI, ARTIS_TURLERI } from "@/modules/dava-dosyasi/lib/dava-degeri";
import { TalepKalemleriPaneli } from "@/modules/dava-dosyasi/components/talep-kalemleri-paneli";
import { VekilPaneli } from "@/modules/dava-dosyasi/components/vekil-paneli";
import { prisma } from "@/core/db/prisma";
import { DosyaSmm } from "@/app/kokpit/smm-hesapla/dosya-smm";
import { DosyaReceteleri } from "@/app/kokpit/receteler/dosya-receteleri";
import { DosyaGorevleri, type DosyaGorevi } from "@/app/kokpit/isler/dosya-gorevleri";
import { durumBilgisi } from "@/app/kokpit/isler/durum";
import { YOL_ADLARI } from "@/modules/dava-dosyasi/lib/hesap-ozeti-yollari";
import { AkisBandi } from "@/modules/akis/components/akis-bandi";
import { AkisSecimi } from "@/modules/akis/components/akis-secimi";
import { IHTAR, OZEL_ON_EKI, YARGILAMA, akisAdi, akisBelirle, type AkisIzi } from "@/modules/akis/lib/tanim";
import { NotlarPaneli } from "@/modules/dosya-notlari/components/notlar-paneli";
import { notBolumleriGetir } from "@/modules/dosya-notlari/lib/veri";
import { EvrakPaneli, type EvrakKaydi } from "@/modules/cmk-dosyalari/components/evrak-paneli";
import { CMKEkModulu } from "@/modules/cmk-dosyalari/components/cmk-ek-modulu";
import { DosyaBaglayici } from "@/modules/dava-dosyasi/components/dosya-baglayici";
import { kokpitNoGoster, kayitNoGoster, buroNoGoster } from "@/modules/dava-dosyasi/lib/kokpit-no";
import { Dugme } from "@/core/ui/button";
import { KutuEkle, SatirKutulari } from "@/modules/dava-dosyasi/components/satir-kutulari";
import { SATIR_PANEL_ONEKI } from "@/modules/dava-dosyasi/lib/satir-kutusu";
import { MuvekkilYerinde } from "@/modules/dava-dosyasi/components/muvekkil-yerinde";
import { KarsiTarafYerinde } from "@/modules/dava-dosyasi/components/karsi-taraf-yerinde";
import { DuzenlenebilirKart, type KartAlani } from "@/core/ui/duzenlenebilir-kart";
import type { DurumTuruKaydi } from "@/modules/dava-dosyasi/lib/actions";
import { DosyaDurumBandi } from "@/modules/dava-dosyasi/components/dosya-durum-bandi";
import { GorevsizlikKarti } from "@/modules/dava-dosyasi/components/gorevsizlik-karti";
import type { BirimGecmisKaydi } from "@/modules/dava-dosyasi/lib/gorevsizlik-actions";
import { adliBirimleriListele } from "@/modules/dava-dosyasi/lib/adli-birim";
import { etiketleriGetir } from "@/core/arayuz-etiketi/queries";
import { FormKarti } from "@/core/ui/form-karti";
import { DosyaBirlikteUyarisi } from "@/core/birlikte/dosya-birlikte-uyarisi";
import { TeyitBekleyenOdemeUyarisi } from "@/core/birlikte/teyit-bekleyen-odeme-uyarisi";
import { MuvekkilAdi } from "@/modules/musteri/components/muvekkil-adi";
import { TebligatPaneli, type TebligatKaydi } from "@/modules/tebligat/components/tebligat-paneli";
import { HarcamaListesi } from "@/modules/dava-dosyasi/components/harcama-listesi";
import { aktifHesaplar } from "@/core/hesap/hesaplar";
import { talepNo } from "@/modules/odeme-talebi/lib/ortak";
import { turAdi } from "@/modules/dava-dosyasi/lib/harcama-turu";
import { masrafTuruDuzenleyici } from "@/modules/dava-dosyasi/components/masraf-turu-duzenleyici";
import { AcilisPaketi } from "@/modules/dava-dosyasi/components/acilis-paketi";
import { acilisVerisi } from "@/modules/dava-dosyasi/lib/acilis-paketi";
import { MasrafFormu } from "@/modules/dava-dosyasi/components/masraf-formu";
import { masrafEkle } from "@/modules/dava-dosyasi/lib/cari-sistem-actions";

const tarihFormatlayici = new Intl.DateTimeFormat("tr-TR");

// FormKarti icinde salt-okunur bir alan/deger cifti - Dava Dosyasi
// formundaki Etiket+Girdi ikilisinin goruntuleme-modu karsiligi, ayni
// kart yapisi iki ekranda da tutarli kalsin diye.
function Bilgi({ baslik, children }: { baslik: string; children: React.ReactNode }) {
  return (
    <div className="mb-4 text-sm last:mb-0">
      <p className="text-white/45">{baslik}</p>
      <div className="text-white">{children}</div>
    </div>
  );
}

// Birden fazla kisi/kurum varsa alt alta, sira numarali; tek ise duz metin;
// hic yoksa "—". Taraflar kartinda kullanilir.
// Tek taraf ise duz ad, birden fazlaysa "1. A  2. B" numarali satirlar.
// Sıra numarası: yanındaki tutar/ad ile karışmasın diye yuvarlak rozet.
function SiraRozeti({ no }: { no: number }) {
  return (
    <span
      aria-label={`${no}. sıra`}
      className="mr-1.5 inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-1 align-middle text-xs font-bold leading-none text-[#8fb4e8]"
    >
      {no}
    </span>
  );
}

// Karşı taraf başına tutulan kutu değeri ({tarafId: yazı}) vitrinde düz yazı olarak görünür.
function tarafliDegeriYaz(deger: string): string {
  if (!deger.startsWith("{")) return deger;
  try {
    return Object.values(JSON.parse(deger) as Record<string, string>).join(", ");
  } catch {
    return deger;
  }
}

function NumaraliAdlar({ adlar }: { adlar: string[] }) {
  if (adlar.length === 0) return <>—</>;
  if (adlar.length === 1) return <>{adlar[0]}</>;
  return (
    <>
      {adlar.map((ad, i) => (
        <span key={i} className="mr-3 inline-block">
          <SiraRozeti no={i + 1} />{ad}
        </span>
      ))}
    </>
  );
}

function MuvekkilAdlari({ muvekkiller, serbestAd, serbestTckn }: { muvekkiller: { id: string; ad: string; kimlikNo: string | null; tuzel: boolean }[]; serbestAd?: string | null; serbestTckn?: string | null }) {
  if (muvekkiller.length === 0) return serbestAd ? <MuvekkilAdi id={null} ad={serbestAd} kimlikNo={serbestTckn ?? null} /> : <>—</>;
  return (
    <>
      {muvekkiller.map((m, i) => (
        <span key={m.id} className="mr-3 inline-block">
          {muvekkiller.length > 1 && <SiraRozeti no={i + 1} />}
          <MuvekkilAdi id={m.id} ad={m.ad} kimlikNo={m.kimlikNo} tuzel={m.tuzel} />
        </span>
      ))}
    </>
  );
}

function SiraliListe({ children }: { children: React.ReactNode[] }) {
  if (children.length === 0) return <>—</>;
  if (children.length === 1) return <>{children[0]}</>;
  return (
    <ol className="m-0 list-none space-y-1 p-0">
      {children.map((c, i) => (
        <li key={i} className="flex items-start gap-2">
          <SiraRozeti no={i + 1} />
          <span className="min-w-0 break-words">{c}</span>
        </li>
      ))}
    </ol>
  );
}

export default async function DavaDosyasiDetaySayfasi({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ sekme?: string; alt?: string }>;
}) {
  const { id } = await params;
  const { sekme, alt } = await searchParams;
  const aktifSekme = sekme === "ekonomi" || sekme === "evrak" || sekme === "gorevler" || sekme === "tebligat" || sekme === "notlar" || sekme === "receteler" || sekme === "smm" || sekme === "harcamalar" ? sekme : "genel";
  const dosyaGorevleri: DosyaGorevi[] = [];
  let gorevKisileri: { id: string; adSoyad: string }[] = [];
  if (aktifSekme === "gorevler") {
    const [isler, kisiler] = await Promise.all([
      prisma.is.findMany({ where: { dosyaId: id }, orderBy: { olusturmaTarihi: "desc" }, select: { id: true, baslik: true, durum: true, sorumluId: true, vade: true } }),
      prisma.kullanici.findMany({ where: { aktifMi: true }, select: { id: true, adSoyad: true }, orderBy: { adSoyad: "asc" } }),
    ]);
    gorevKisileri = kisiler;
    const adlar = new Map(kisiler.map((x) => [x.id, x.adSoyad]));
    for (const i of isler) {
      const d = durumBilgisi(i.durum);
      dosyaGorevleri.push({ id: i.id, baslik: i.baslik, durumAd: d.ad, renk: d.renk, kapali: i.durum === "TAMAMLANDI", sorumluAd: i.sorumluId ? (adlar.get(i.sorumluId) ?? "—") : "Atanmadı", vade: i.vade ? i.vade.toISOString().slice(0, 10) : "" });
    }
  }
  let tebligatKayitlari: TebligatKaydi[] = [];
  if (aktifSekme === "tebligat") {
    const t = await prisma.dosyaTebligati.findMany({ where: { dosyaId: id }, orderBy: [{ sonTarih: { sort: "asc", nulls: "last" } }, { olusturmaTarihi: "desc" }] });
    const gun = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
    const gorevIdleri = t.flatMap((x) => [x.gorevId, x.donusGorevId]).filter((g): g is string => !!g);
    const acikGorevler = new Set(
      gorevIdleri.length ? (await prisma.is.findMany({ where: { id: { in: gorevIdleri }, durum: { not: "TAMAMLANDI" } }, select: { id: true } })).map((g) => g.id) : [],
    );
    tebligatKayitlari = t.map((x) => ({ bilaTarihi: gun(x.bilaTarihi), bilaSebebi: x.bilaSebebi, evrakDondu: x.evrakDondu, donusTarihi: gun(x.donusTarihi), silindi: !!x.silinmeTarihi, gorevAcik: !!x.gorevId && acikGorevler.has(x.gorevId), donusGorevAcik: !!x.donusGorevId && acikGorevler.has(x.donusGorevId), gecmis: Array.isArray(x.gecmis) ? (x.gecmis as TebligatKaydi["gecmis"]) : [], id: x.id, yon: x.yon, baslik: x.baslik, muhatap: x.muhatap, yol: x.yol, barkod: x.barkod, gonderimTarihi: gun(x.gonderimTarihi), tebligTarihi: gun(x.tebligTarihi), durum: x.durum, sureGun: x.sureGun, sonTarih: gun(x.sonTarih), not: x.not }));
  }
  const [dosya, kullanici, anaDosyaAdaylari, etiketler, dosyaTurleri, yargiKollari, durumKodlari, uyusmazlikTurleri, hukukDallari, muvekkilSifatlari, davaTurleri, vekilAdaylari, calisilanAvukatlar, birimKatalogu, disDurumlar] = await Promise.all([
    davaDosyasiGetir(id),
    mevcutKullanici(),
    anaDosyaAdaylariniGetir(id),
    etiketleriGetir(),
    secenekleriGetir("dosya_turu"),
    secenekleriGetir("yargi_kolu"),
    secenekleriGetir("dosya_durum_kodu"),
    secenekleriGetir("hukuki_iliski_turu"),
    secenekleriGetir("hukuk_dali"),
    secenekleriGetir("muvekkil_sifati"),
    secenekleriGetir("dava_turu"),
    vekilAdaylariniGetir(),
    calisilanAvukatlariGetir(),
    adliBirimleriListele(),
    secenekleriGetir("dava_dosyasi_durumu"),
  ]);
  if (!dosya) notFound();
  const torbaMi = Boolean(dosya.uyusmazlikGrubu && torbaKumeMi(dosya.uyusmazlikGrubu.ad, dosya.uyusmazlikGrubu.musteri.adSoyadUnvan));
  const kumeAdaylari = dosya.uyusmazlikGrubuId && !torbaMi ? await kumeyeEklenebilirDosyalar(dosya.uyusmazlikGrubuId) : [];
  const kumeKurma = torbaMi || !dosya.uyusmazlikGrubu ? await kumeKurmaVerisi(id) : null;
  const cantaListeleri = kullanici ? await dosyaCantaListeleri(kullanici.kullaniciId, dosya.id) : [];
  const cmkNufusKisileri = dosya.tur?.kod === "cmk_dosyasi" && aktifSekme === "genel"
    ? await prisma.cMKNufusKisisi.findMany({ where: { davaDosyasiId: id }, orderBy: [{ sira: "asc" }, { createdAt: "asc" }] })
    : [];
  const istenenOzet = dosya.muvekkiller.length > 0
    ? await prisma.hesapOzetiKaydi.findFirst({
        where: { musteriId: { in: dosya.muvekkiller.map((m) => m.musteriId) }, sonuc: "GONDERILDI" },
        orderBy: { sonucTarihi: "desc" },
        select: { toplam: true, sonucTarihi: true, yol: true },
      })
    : null;
  // Dosya akisi: turun varsayilani ya da dosyada secilen akis.
  const akisListeleri = await prisma.secenekListesi.findMany({
    where: { OR: [{ anahtar: { in: [YARGILAMA, IHTAR] } }, { anahtar: { startsWith: OZEL_ON_EKI } }] },
    orderBy: { anahtar: "asc" },
    select: { anahtar: true, ad: true, aciklama: true },
  });
  const akis = akisBelirle(dosya.akisAnahtari, dosya.tur?.kod ?? null, akisListeleri);
  const akisListesi = akisListeleri.find((l) => l.anahtar === akis);
  const yargilamaMi = akis === YARGILAMA;
  const [ihtarGonderimi, akisAsamalari, akisGorevleri] = yargilamaMi
    ? [null, [], []]
    : await Promise.all([
        akis === IHTAR ? prisma.ihtarGonderimi.findUnique({ where: { dosyaId: id } }) : null,
        prisma.secenekDegeri.findMany({
          where: { liste: { anahtar: akis } },
          orderBy: [{ siraNo: "asc" }, { olusturmaTarihi: "asc" }],
          select: { id: true, kod: true, etiket: true, aktifMi: true },
        }),
        prisma.is.findMany({ where: { kaynak: { startsWith: `akis:${id}:` }, durum: { not: "TAMAMLANDI" } }, select: { kaynak: true } }),
      ]);

  // Notlar sekmesi: baska avukatların "avukata özel" bölümleri hiç çekilmez.
  const notBolumleri = aktifSekme === "notlar" && kullanici ? await notBolumleriGetir(id, kullanici.kullaniciId) : [];

  // Dosya Evrakları sekmesi: baska avukatların "avukata özel" evrakları hiç çekilmez.
  let evrakKayitlari: EvrakKaydi[] = [];
  if (aktifSekme === "evrak") {
    const evraklar = await prisma.cMKEvrak.findMany({
      where: { davaDosyasiId: id, OR: [{ ozelKullaniciId: null }, { ozelKullaniciId: kullanici?.kullaniciId ?? "-" }] },
      select: { id: true, ad: true, klasor: true, evrakTarihi: true, mimeTipi: true, boyutBayt: true, onizlemeTuru: true, ozelKullaniciId: true },
    });
    evrakKayitlari = evraklar.map(({ ozelKullaniciId, ...e }) => ({
      ...e,
      ozel: ozelKullaniciId !== null,
      evrakTarihi: e.evrakTarihi ? e.evrakTarihi.toISOString().slice(0, 10) : null,
      onizlemeTuru: e.onizlemeTuru as EvrakKaydi["onizlemeTuru"],
    }));
  }

  // Ana dosyaysa: kendisi + alt dosyalari (Dosya Ekonomisi > Ozet sekmesinde
  // her birinin net durumu ve toplami gosterilir).
  const agacDosyalari =
    dosya.altDosyalar.length > 0
      ? [
          { id, no: kokpitNoGoster(dosya), konu: dosya.konu },
          ...dosya.altDosyalar.map((a) => ({
            id: a.id,
            no: kokpitNoGoster({ ...a, anaDosya: dosya }),
            konu: a.konu,
          })),
        ]
      : [];
  const agacIdleri = agacDosyalari.map((d) => d.id);
  const musteriId = dosya.muvekkiller[0]?.musteriId ?? null;
  const dosyaEkonomisi = musteriId
    ? await kapsamOzeti({ musteriId, dosyaId: id })
    : { paraBakiyesi: 0, digerBorclar: 0, net: 0, hesaplar: [] };
  const agacNet =
    musteriId && agacIdleri.length > 0
      ? (await Promise.all(agacIdleri.map((i) => kapsamOzeti({ musteriId, dosyaId: i })))).reduce((t, o) => t + o.net, 0)
      : null;
  const paraFormatlayici = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
  // Dosya basligindaki bakiye uyarilari: bakiyesi olan her cari hesap kendi adiyla. Isaret muvekkil
  // acisindan: ARTI = muvekkil adina dosyada duran para (kullanilabilir/iade), EKSI = muvekkilden
  // istenecek tutar. Para hesabinda bakiye = alacak - borc (zaten artisi muvekkil lehine); digerlerinde
  // bakiye = borc - alacak oldugundan isaret ters cevrilir. Adliyede tutulan hesaplar uyari disi.
  const bakiyeEtiketleri = dosyaEkonomisi.hesaplar
    .filter((h) => !h.tutulanHesapMi || h.iadeHesabiMi)
    .map((h) => {
      let tutar = Math.round((h.paraHesabiMi || h.iadeHesabiMi ? h.bakiye : -h.bakiye) * 100) / 100;
      // Avans hesabi eksiye dusmez (yalniz Avans'a virmanla giren para gorunur); eksi: Harcama / Akdi Vekalet.
      if (h.grup === "MUVEKKIL" && !h.paraHesabiMi && !h.iadeHesabiMi && /avans/i.test(h.ad)) tutar = Math.max(0, tutar);
      return { hesapId: h.hesapId, ad: h.ad, tutar, artiMi: tutar > 0, karsiTarafMi: h.grup === "BORCLU", karsiParaMi: h.grup === "BORCLU" && h.paraHesabiMi, iadeMi: h.iadeHesabiMi };
    })
    .filter((e) => e.tutar !== 0);

  const silmeYetkisiVar = Boolean(kullanici && silebilirMi(kullanici.rol));
  // Ekonomi panelinde kayit degistirme/silme: yonetici + finans yetkilisi.
  const ekonomiYetkisiVar = await ekonomiDuzenleyebilirMi();
  // Baslik/etiket degisikligi tum kullanicilari etkiledigi icin yalniz yonetici.
  const etiketDuzenleyebilir = silmeYetkisiVar;
  const asamaRenkleri: Record<string, string> = Object.fromEntries(
    (await prisma.asamaRengi.findMany({ select: { kod: true, renk: true } })).map((r) => [r.kod, r.renk]),
  );
  // Dosya vitrini: yerleşik bilgiler + özel (yapboz) alanlar; hangi anahtarların görüneceği kişisel > büro standardı > varsayılan.
  const vitrinYerlesik = [
              { anahtar: "kokpitNo", ad: "Kokpit No", deger: kokpitNoGoster(dosya) },
              { anahtar: "buroNo", ad: "Büro No", deger: dosya.buroNo ? buroNoGoster(dosya.buroNo) : null },
              { anahtar: "durum", ad: "Durum", deger: dosya.durum.etiket },
    { anahtar: "durusma", ad: "Duruşma", deger: dosya.durusmaTarihi ? tarihSaatYaz(dosya.durusmaTarihi) : null },
              { anahtar: "birim", ad: "Birim", deger: dosya.birimAdi },
              { anahtar: "dosyaNo", ad: "Dosya No", deger: [dosya.dosyaNo, ...dosya.ekNumaralar.map((n) => `${n.dosyaNo} (ek)`)].filter(Boolean).join(" · ") || null },
              { anahtar: "muvekkil", ad: "Müvekkil", deger: dosya.muvekkiller.map((m) => m.musteri.adSoyadUnvan).join(", ") || dosya.cmkEki?.muvekkilAdi || null },
              { anahtar: "karsiTaraf", ad: "Karşı Taraf", deger: dosya.karsiTaraflar.map((kt) => kt.karsiTaraf.ad).join(", ") || null },
              { anahtar: "konu", ad: "Konu", deger: dosya.hukukiIliskiTuru?.etiket ?? (dosya.davaKonusu || dosya.konu) ?? null },
            
  ];
  const vitrinOzel = (
    await prisma.genelAlanTanimi.findMany({
      where: { gizli: false, panel: { gizli: false, OR: [{ dosyaTuruKodu: null }, { dosyaTuruKodu: dosya.tur?.kod ?? "__yok__" }] } },
      orderBy: [{ panel: { sira: "asc" } }, { sira: "asc" }],
      select: { id: true, ad: true, veriTuru: true, degerler: { where: { dosyaId: id }, select: { deger: true } } },
    })
  ).map((a) => ({ anahtar: `ozel:${a.id}`, ad: a.ad, deger: a.degerler[0] ? (a.veriTuru === "tarih" ? tarihDegeriYaz(a.degerler[0].deger) : tarafliDegeriYaz(a.degerler[0].deger)) : null }));
  const vitrinOgeleri = [...vitrinYerlesik, ...vitrinOzel];
  const vitrinKayitlari = await prisma.vitrinTercihi.findMany({ where: { kapsam: { in: ["STANDART", `K:${kullanici?.kullaniciId ?? "-"}`] } }, select: { kapsam: true, anahtarlar: true } });
  const vitrinOku = (kapsam: string): string[] | null => {
    const k = vitrinKayitlari.find((x) => x.kapsam === kapsam);
    if (!k) return null;
    try {
      const v = JSON.parse(k.anahtarlar);
      return Array.isArray(v) ? v.filter((x: unknown): x is string => typeof x === "string") : null;
    } catch {
      return null;
    }
  };
  const vitrinKisisel = vitrinOku(`K:${kullanici?.kullaniciId ?? "-"}`);
  const vitrinStandart = vitrinOku("STANDART");
  const vitrinKaynak: "kisisel" | "standart" | "fabrika" = vitrinKisisel ? "kisisel" : vitrinStandart ? "standart" : "fabrika";
  const vitrinEtkin = vitrinKisisel ?? vitrinStandart ?? vitrinYerlesik.map((o) => o.anahtar);

  // Yapboz özel paneller (yalnız Genel sekmesi): bu dosya türüne ya da tüm türlere ait paneller + bu dosyanın alan değerleri.
  const ozelPaneller: OzelPanel[] =
    aktifSekme === "genel"
      ? (
          await prisma.genelPanelTanimi.findMany({
            where: { OR: [{ dosyaTuruKodu: null }, { dosyaTuruKodu: dosya.tur?.kod ?? "__yok__" }] },
            orderBy: [{ sira: "asc" }, { createdAt: "asc" }],
            include: { alanlar: { orderBy: [{ sira: "asc" }, { createdAt: "asc" }], include: { degerler: { where: { dosyaId: id }, select: { deger: true } } } } },
          })
        ).map((p) => ({
          id: p.id,
          ad: p.ad,
          gizli: p.gizli,
          alanlar: p.alanlar.map((a) => ({ id: a.id, ad: a.ad, veriTuru: a.veriTuru, zorunluluk: a.zorunluluk, gizli: a.gizli, deger: a.degerler[0]?.deger ?? "", secenekler: secenekDizisi(a.secenekler) })),
        }))
      : [];
  const yonetici = kullanici?.rol === "YONETICI";
  const turKodu = dosya.tur?.kod ?? null;
  const satirKutulari = new Map<string, OzelPanel["alanlar"]>();
  for (const p of ozelPaneller) {
    if (!p.ad.startsWith(SATIR_PANEL_ONEKI)) continue;
    const satir = p.ad.slice(SATIR_PANEL_ONEKI.length);
    satirKutulari.set(satir, [...(satirKutulari.get(satir) ?? []), ...p.alanlar]);
  }
  const karsiTaraflar = dosya.karsiTaraflar.map((kt) => ({ id: kt.karsiTarafId, ad: kt.karsiTaraf.ad }));
  const kutular = (satir: string) => (
    <SatirKutulari dosyaId={id} alanlar={satirKutulari.get(satir) ?? []} yonetici={yonetici} taraflar={satir === "karsiTaraflar" ? karsiTaraflar : undefined} />
  );
  const satirAlti = Object.fromEntries([...satirKutulari.keys()].map((s) => [s, kutular(s)]));
  const satirEkle = (anahtarlar: string[]) =>
    yonetici ? Object.fromEntries(anahtarlar.map((s) => [s, <KutuEkle key={s} turKodu={turKodu} satir={s} />])) : undefined;
  const cmkMi = dosya.tur?.kod === "cmk_dosyasi";
  // Yargi Kolu alani dava ve CMK dosyalarinda anlamlidir.
  const davaMi = dosya.tur?.kod === "dava_dosyasi" || cmkMi;
  const bosSecenekli = (liste: { id: string; etiket: string }[], bosEtiket: string) => [
    { value: "", label: bosEtiket },
    ...liste.map((o) => ({ value: o.id, label: o.etiket })),
  ];
  const taraflarAlanlari: KartAlani[] = [
    {
      anahtar: "muvekkiller",
      varsayilanEtiket: "Müvekkil",
      tip: "salt",
      gosterim: dosya.muvekkiller.length === 0 && dosya.cmkEki?.muvekkilAdi ? (
        <MuvekkilAdi id={null} ad={dosya.cmkEki.muvekkilAdi} kimlikNo={dosya.cmkEki.tckn} />
      ) : (
        <SiraliListe>
          {dosya.muvekkiller.map((m) => (
            <MuvekkilAdi key={m.musteriId} id={m.musteriId} ad={m.musteri.adSoyadUnvan} kimlikNo={m.musteri.kimlikNo} tuzel={m.musteri.tip.kod === "tuzel_kisi"} />
          ))}
        </SiraliListe>
      ),
    },
    {
      anahtar: "karsiTaraflar",
      varsayilanEtiket: "Karşı Taraf",
      tip: "salt",
      gosterim: (
        <SiraliListe>{dosya.karsiTaraflar.map((kt) => <span key={kt.karsiTarafId}>{kt.karsiTaraf.ad}</span>)}</SiraliListe>
      ),
    },
    {
      anahtar: "muvekkilSifatiId",
      varsayilanEtiket: "Müvekkil Sıfatı",
      tip: "secim",
      deger: dosya.muvekkilSifatiId ?? "",
      gosterim: muvekkilSifatiMetni(dosya),
      // Icra disi dosyada "Alacaklı" ve "Borçlu" secilemez (Borçlu: mevcut deger bozulmasin diye secili ise listede kalir).
      // Ceza davasinda yalnizca Magdur / Musteki / Sanik; diger dosyalarda bu uc sifat cikmaz.
      secenekler: muvekkilSifatlari
        .filter((o) => {
          const cezaSifati = ["magdur", "musteki", "sanik"].includes(o.kod);
          const cezaMi = dosya.yargiKolu?.kod === "ceza";
          if (o.kod === "alacakli" && dosya.tur?.kod !== "icra_dosyasi") return false;
          if (o.id === dosya.muvekkilSifatiId) return true;
          return cezaMi ? cezaSifati : !cezaSifati;
        })
        .filter((o) => !(dosya.tur?.kod !== "icra_dosyasi" && o.kod === "borclu" && o.id !== dosya.muvekkilSifatiId))
        .map((o) => ({ value: o.id, label: o.etiket })),
    },
  ];
  const kunyeAlanlari: KartAlani[] = [
    taraflarAlanlari[2],
    {
      anahtar: "turId",
      varsayilanEtiket: "Tür",
      tip: "secim",
      deger: dosya.turId ?? "",
      gosterim: dosya.tur?.kod === "dava_dosyasi" && sorusturmaMi(dosya.birimAdi, dosya.dosyaNo) ? "Soruşturma Dosyası" : (dosya.tur?.etiket ?? "—"),
      secenekler: dosyaTurleri.map((o) => ({ value: o.id, label: o.etiket })),
    },
    ...(davaMi
      ? [
          {
            anahtar: "yargiKoluId",
            varsayilanEtiket: "Yargı Kolu",
            tip: "secim" as const,
            deger: dosya.yargiKoluId ?? "",
            gosterim: dosya.yargiKolu?.etiket ?? "—",
            secenekler: bosSecenekli(yargiKollari, "Seçiniz…"),
          },
        ]
      : []),
    {
      anahtar: "birimAdi",
      varsayilanEtiket: "Birim",
      tip: "secim",
      deger: dosya.birimAdi ?? "",
      gosterim: dosya.birimAdi ?? "—",
      secenekler: [
        { value: "", label: "Seçiniz…" },
        ...[...(dosya.birimAdi && !birimKatalogu.includes(dosya.birimAdi) ? [dosya.birimAdi] : []), ...birimKatalogu].map((b) => ({ value: b, label: b })),
      ],
    },
    {
      anahtar: "dosyaNo",
      varsayilanEtiket: dosyaNoEtiketi(dosya.dosyaNo),
      tip: "metin",
      deger: dosya.dosyaNo ?? "",
      gosterim: dosya.dosyaNo ?? "—",
    },
    ...(talimatKaynagi(dosya.dosyaNo, dosya.konu)
      ? [
          {
            anahtar: "talimatKaynagi",
            varsayilanEtiket: "Talimatı Veren Mahkeme / Asıl Esas",
            tip: "salt" as const,
            gosterim: talimatKaynagi(dosya.dosyaNo, dosya.konu),
          },
        ]
      : []),
    {
      anahtar: "buroNo",
      varsayilanEtiket: "Objekt Büro No (BN)",
      tip: "metin",
      deger: dosya.buroNo ?? "",
      gosterim: buroNoGoster(dosya.buroNo),
    },
  ];
  const muvekkilDavali = (dosya.muvekkilSifatiDegeri?.etiket ?? "").toLocaleLowerCase("tr-TR").includes("davalı");
  const konuSecenegi = uyusmazlikTurleri.find((t) => t.id === dosya.hukukiIliskiTuruId);
  const turSecenegi = davaTurleri.find((t) => t.id === dosya.davaTuruId);
  const hukukDali = hukukDallari.find((d) => d.id === (konuSecenegi?.ustId ?? turSecenegi?.ustId));
  const talepMaddeleri = (dosya.talepSonucu ?? "").split("\n").filter(Boolean);
  const talepEkstralari = ekstralariAyikla(dosya.talepKalemleri);
  const [talepKalemTurleri, talepArtisTurleri, talepKalemOnerileri] = await Promise.all([
    secenekleriVarsayilanla("talep_kalem_turu", KALEM_TURLERI),
    secenekleriVarsayilanla("talep_artis_turu", ARTIS_TURLERI),
    secenekleriVarsayilanla("talep_kalem_onerisi", KALEM_ONERILERI),
  ]);
  const davaDegeri = toplamlariYaz(davaDegeriToplamlari(talepMaddeleri, talepEkstralari));
  const icraMi = dosya.tur?.kod === "icra_dosyasi";
  const dEtiket = degerEtiketleri(icraMi);
  const icerikAlanlari: KartAlani[] = [
    {
      anahtar: "hukukDali",
      varsayilanEtiket: "Hukuk Dalı",
      tip: "salt",
      gosterim: hukukDali?.etiket ?? "—",
    },
    {
      anahtar: "davaTuruId",
      varsayilanEtiket: "Dava Türü",
      tip: "secim",
      deger: dosya.davaTuruId ?? "",
      gosterim: dosya.davaTuru?.etiket ?? "—",
      secenekler: [
        { value: "", label: "—" },
        ...davaTurleri.map((o) => {
          const dal = hukukDallari.find((d) => d.id === o.ustId);
          return { value: o.id, label: dal ? `${dal.etiket} › ${o.etiket}` : o.etiket };
        }),
      ],
    },
    {
      anahtar: "hukukiIliskiTuruId",
      varsayilanEtiket: "Dava Konusu",
      tip: "secim",
      deger: dosya.hukukiIliskiTuruId ?? "",
      gosterim: dosya.hukukiIliskiTuru?.etiket ?? "—",
      secenekler: [
        { value: "", label: "—" },
        ...uyusmazlikTurleri.map((o) => {
          const dal = hukukDallari.find((d) => d.id === o.ustId);
          return { value: o.id, label: dal ? `${dal.etiket} › ${o.etiket}` : o.etiket };
        }),
      ],
    },
    {
      anahtar: "talepSonucu",
      varsayilanEtiket: dEtiket.baslik,
      tip: "cokSatir",
      deger: dosya.talepSonucu ?? "",
      gosterim: dosya.talepSonucu ? (
        <>
        <ol className="m-0 list-none space-y-1 p-0">
          {dosya.talepSonucu.split("\n").map((madde, i) => (
            <li key={i} className="flex items-start gap-2">
              <SiraRozeti no={i + 1} />
              <span className="min-w-0 break-words">{madde}</span>
            </li>
          ))}
        </ol>
        {davaDegeri && (
          <p className="mt-1.5 text-sm">
            <span className="text-white/50">{dEtiket.toplam}: </span>
            <span className="font-semibold text-white">{davaDegeri}</span>
          </p>
        )}
        </>
      ) : (
        "—"
      ),
    },
  ];
  const agacAlanlari: KartAlani[] = [
    ...(dosya.uyusmazlikGrubu
      ? [
          {
            anahtar: "grupDosya",
            varsayilanEtiket: "Grup dosya",
            tip: "salt" as const,
            gosterim: (
              <Link
                href={`/kokpit/dava-dosyalari/gruplar/${dosya.uyusmazlikGrubu.id}`}
                className="hover:text-[#6db8ff] hover:underline"
              >
                {dosya.uyusmazlikGrubu.ad}
              </Link>
            ),
          },
        ]
      : []),
    ...(dosya.anaDosya
      ? [
          {
            anahtar: "anaDosya",
            varsayilanEtiket: "Ana dosya",
            tip: "salt" as const,
            gosterim: (
              <>
                <Link
                  href={`/kokpit/dava-dosyalari/${dosya.anaDosya.id}`}
                  className="hover:text-[#6db8ff] hover:underline"
                >
                  {kayitNoGoster(dosya.anaDosya.kayitNo)}
                  {dosya.anaDosya.buroNo ? ` · BN-${dosya.anaDosya.buroNo}` : ""}
                  {dosya.anaDosya.dosyaNo ? ` · ${dosya.anaDosya.dosyaNo}` : ""} — {dosya.anaDosya.konu}
                </Link>
                <span className="ml-2 text-xs text-white/45">(eski numarası {kayitNoGoster(dosya.kayitNo)})</span>
              </>
            ),
          },
        ]
      : []),
    ...(dosya.altDosyalar.length > 0
      ? [
          {
            anahtar: "altDosyalar",
            varsayilanEtiket: "Alt dosyalar",
            tip: "salt" as const,
            gosterim: (
              <span className="mt-1 flex flex-col gap-1.5">
                {dosya.altDosyalar.map((alt) => (
                  <Link
                    key={alt.id}
                    href={`/kokpit/dava-dosyalari/${alt.id}`}
                    className="glass block rounded-xl px-3 py-2 text-white/85 hover:bg-white/[0.06] hover:text-[#6db8ff]"
                  >
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-xs font-bold tracking-wide text-[#8fb4e8]">
                        {kokpitNoGoster({ ...alt, anaDosya: dosya })}
                      </span>
                      {alt.birimAdi && <span className="text-sm font-semibold text-white">{alt.birimAdi}</span>}
                      <span className={alt.birimAdi ? "rounded-md bg-[var(--accent-soft)] px-1.5 py-0.5 text-sm font-semibold text-[#8fb4e8]" : "text-sm font-semibold text-white"}>{alt.dosyaNo ?? "—"}</span>
                      <span className="ml-auto rounded-full bg-white/[0.08] px-2 py-0.5 text-xs font-medium text-white/70">{alt.durum.etiket}</span>
                    </span>
                    <span className="block text-xs text-white/45">
                      {[alt.tur?.kod === "dava_dosyasi" && sorusturmaMi(alt.birimAdi, alt.dosyaNo) ? "Soruşturma Dosyası" : alt.tur?.etiket, alt.konu].filter(Boolean).join(" · ")}
                    </span>
                  </Link>
                ))}
              </span>
            ),
          },
        ]
      : []),
  ];

  // Harcamalar sekmesindeki para çıkışı formu: dosyanın müvekkili varsa, Harcama (masraf) hesabının varsayılan cari koduyla.
  const masrafHesabi = musteriId
    ? await prisma.cariHesap.findFirst({ where: { masrafHesabiMi: true, aktifMi: true }, orderBy: { no: "asc" }, select: { eskiKod: true } })
    : null;
  const masrafFormu = musteriId ? (
    <MasrafFormu
      satir
      varsayilanPersonel={kullanici?.adSoyad ?? ""}
      idOnEki="panel-"
      turDuzenleyici={await masrafTuruDuzenleyici()}
      action={masrafEkle.bind(null, musteriId)}
      varsayilanCariKod={masrafHesabi?.eskiKod ?? undefined}
      dosyaSecimi={{ sabitDosyaId: id }}
      karsiTaraflar={dosya.karsiTaraflar.map((kt) => ({ id: kt.karsiTarafId, ad: kt.karsiTaraf.ad }))}
    />
  ) : null;

  const harcamaBelgeleri = aktifSekme === "harcamalar"
    ? await prisma.cMKEvrak.findMany({
        where: { davaDosyasiId: id, klasor: "Harcama Belgeleri", OR: [{ ozelKullaniciId: null }, { ozelKullaniciId: kullanici?.kullaniciId ?? "-" }] },
        orderBy: { createdAt: "desc" },
        select: { id: true, ad: true, createdAt: true },
      })
    : [];

  const [harcamaSatirlari, harcamaTurleri] = aktifSekme === "harcamalar"
    ? await Promise.all([
        prisma.dosyaMasrafi.findMany({ where: { dosyaId: id }, include: { tur: { include: { ust: true } }, durum: true }, orderBy: [{ tarih: "desc" }, { olusturmaTarihi: "desc" }] }),
        secenekleriGetir("masraf_turu"),
      ])
    : [[], []];

  // Harcamalar listesi: ödeyen hesap ve bağlı ödeme talepleri.
  const [harcamaHesaplari, harcamaTalepleri] = harcamaSatirlari.length > 0
    ? await Promise.all([
        aktifHesaplar(),
        prisma.odemeTalebi.findMany({
          where: { id: { in: harcamaSatirlari.flatMap((m) => (m.odemeTalebiId ? [m.odemeTalebiId] : [])) } },
          select: { id: true, no: true, talepTarihi: true, durum: true },
        }),
      ])
    : [[], []];
  const gunYaz = (t: Date) => t.toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" });
  const harcamaListesi = harcamaSatirlari.map((m) => {
    const hesap = harcamaHesaplari.find((h) => h.id === m.hesapId) ?? (m.hesapId ? undefined : (harcamaHesaplari.find((h) => h.varsayilanMi) ?? harcamaHesaplari[0]));
    const talep = harcamaTalepleri.find((t) => t.id === m.odemeTalebiId);
    return {
      id: m.id,
      tarih: m.tarih.toLocaleDateString("tr-TR", { timeZone: "UTC" }),
      tarihTeyit: m.tarihTeyitGerekli,
      tur: turAdi(m),
      aciklama: m.aciklama,
      ek: [m.mecra, m.personel].filter(Boolean).join(" · "),
      tutar: Number(m.tutar),
      odeyen: hesap ? [hesap.ad, hesap.sahipAdi].filter(Boolean).join(" — ") : "—",
      iptal: m.durum?.kod === "iptal_edildi",
      hedef: m.yansitmaHedefi,
      karsiTahsil: m.karsiTahsil,
      karsiTahsilTarihi: m.karsiTahsilTarihi ? gunYaz(m.karsiTahsilTarihi) : null,
      istenme: m.istenmeTarihi ? [gunYaz(m.istenmeTarihi), m.istenmeNotu].filter(Boolean).join(" · ") : null,
      talep: talep ? { id: talep.id, no: talepNo(talep.no, talep.talepTarihi), durum: talep.durum } : null,
      dekontBekleniyor: m.dekontBekleniyor,
      izler: m.izler,
    };
  });

  // Açılış paketi yalnız icra takibi dosyalarında.
  const acilis = aktifSekme === "harcamalar" && musteriId && ["icra_dosyasi", "ihtiyati_haciz_dosyasi"].includes(dosya.tur?.kod ?? "")
    ? await acilisVerisi(id, harcamaSatirlari, dosya.karsiTaraflar.map((kt) => kt.karsiTaraf.ad))
    : null;

  const kapakYerlesimi = await kapakYerlesimiGetir();

  const sayfa = (
    <div className="pt-2 md:pt-0">
      <MobilSabitBaslik hedefId="dosya-kunye">
        <p className="truncate">
          {kokpitNoGoster(dosya)}
          {dosya.birimAdi ? ` · ${dosya.birimAdi}` : ""}
          {dosya.dosyaNo ? ` · ${dosya.dosyaNo}` : ""}
        </p>
        <p className="truncate text-xs font-normal text-white/70">
          {dosya.muvekkiller.map((m) => m.musteri.adSoyadUnvan).join(", ") || dosya.cmkEki?.muvekkilAdi || "—"}
          {" ↔ "}
          {dosya.karsiTaraflar.map((kt) => kt.karsiTaraf.ad).join(", ") || "—"}
        </p>
      </MobilSabitBaslik>
      <KunyeSeridi id="dosya-kunye" className="mb-2 md:!static md:mb-1 md:!py-1.5 md:!shadow-none md:!backdrop-blur-none">
        <div className="relative flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
          <div className="min-w-[min(100%,22rem)] flex-1">
            <div className="flex flex-wrap items-center gap-1.5 max-md:pr-28">
              <span
                className="rounded-md bg-white/[0.08] px-2 py-0.5 font-mono text-xs font-semibold tracking-wide text-white"
                title={dosya.anaDosya ? `Eski numarası: ${kayitNoGoster(dosya.kayitNo)}` : "Kokpit No"}
              >
                {kokpitNoGoster(dosya)}
              </span>
              {dosya.buroNo && (
                <span
                  className="rounded-md bg-white/[0.08] px-2 py-0.5 font-mono text-xs font-semibold tracking-wide text-white"
                  title="Objekt Büro No"
                >
                  {buroNoGoster(dosya.buroNo)}
                </span>
              )}
              {/* Durum Kodu (dış durum): yerinde değiştirilir, geri alınabilir. */}
              <CMKDurumSecici
                id={dosya.id}
                alan="durumKodu"
                deger={dosya.durumId}
                secenekler={[...disDurumlar.map((d) => ({ deger: d.id, etiket: d.etiket })), ...(disDurumlar.some((d) => d.id === dosya.durumId) ? [] : [{ deger: dosya.durumId, etiket: `${dosya.durum.etiket} (pasif)` }])]}
              />
              {kullanici && <YildizDugmesi dosyaId={dosya.id} listeler={cantaListeleri} />}
            </div>

            <h1 className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-lg font-bold tracking-tight text-white sm:text-[1.35rem]">
              {dosya.birimAdi || dosya.dosyaNo ? (
                <>
                  {dosya.birimAdi && <span>{dosya.birimAdi}</span>}
                  {dosya.dosyaNo && (
                    <span className="text-[#5ac8fa]">
                      {dosya.dosyaNo}
                    </span>
                  )}
                  {dosya.ekNumaralar.map((n) => (
                    <span key={n.id} title={n.birimAdi ?? undefined} className="rounded-md border border-white/15 px-1.5 py-0 text-sm text-white/75">
                      {n.dosyaNo}
                      {n.birimAdi ? ` · ${n.birimAdi}` : ""}
                    </span>
                  ))}
                </>
              ) : (
                <span>{dosya.hukukiIliskiTuru?.etiket ?? (dosya.davaKonusu || dosya.konu)}</span>
              )}
            </h1>
            {/* Davacı solda, davalı sağda: müvekkil davalıysa karşı taraf kutusu öne (sola), müvekkil kutusu arkaya (sağa) geçer. */}
            <dl className="kunye-detay mt-1.5 grid grid-cols-1 gap-y-1.5 border-t border-white/10 pt-1.5 md:flex md:flex-wrap">
              <div className={`min-w-0 md:border-l md:border-white/15 md:px-5 ${muvekkilDavali ? "order-2" : "order-1 md:!border-l-0 md:!pl-0"}`}>
                <dt className="muv-etiket text-xs">Müvekkil</dt>
                <dd className="break-words text-base font-semibold text-white">
                  <MuvekkilYerinde dosyaId={dosya.id} seciliIdler={dosya.muvekkiller.map((m) => m.musteriId)}>
                    <MuvekkilAdlari muvekkiller={dosya.muvekkiller.map((m) => ({ id: m.musteriId, ad: m.musteri.adSoyadUnvan, kimlikNo: m.musteri.kimlikNo, tuzel: m.musteri.tip.kod === "tuzel_kisi" }))} serbestAd={dosya.cmkEki?.muvekkilAdi} serbestTckn={dosya.cmkEki?.tckn} />
                  </MuvekkilYerinde>
                </dd>
              </div>
              <div className={`min-w-0 md:border-l md:border-white/15 md:px-5 ${muvekkilDavali ? "order-1 md:!border-l-0 md:!pl-0" : "order-2"}`}>
                <dt className="karsi-etiket text-xs">Karşı Taraf</dt>
                <dd className="break-words text-base font-semibold text-white">
                  <KarsiTarafYerinde dosyaId={dosya.id} karsiTaraflar={dosya.karsiTaraflar.map((kt) => ({ id: kt.karsiTarafId, ad: kt.karsiTaraf.ad, tc: kt.karsiTaraf.tanimlayiciKod, detsis: kt.karsiTaraf.detsisNo }))}>
                    <NumaraliAdlar adlar={dosya.karsiTaraflar.map((kt) => kt.karsiTaraf.ad)} />
                  </KarsiTarafYerinde>
                  <div className="text-sm font-normal">
                    {kutular("karsiTaraflar")}
                    {yonetici && <KutuEkle turKodu={turKodu} satir="karsiTaraflar" />}
                  </div>
                </dd>
              </div>
              {(dosya.birimAdi || dosya.dosyaNo) && (
                <div className="min-w-0 md:border-l md:border-white/15 md:px-5 order-3">
                  <dt className="text-xs text-white/55">Konu</dt>
                  <dd className="break-words text-base font-semibold text-white">
                    {dosya.hukukiIliskiTuru?.etiket || dosya.davaKonusu || dosya.konu || (
                      <Link href={`/kokpit/dava-dosyalari/${id}/duzenle`} className="text-sm font-medium text-[#ffd60a] hover:underline">
                        + Konu yaz
                      </Link>
                    )}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <div className="flex max-w-full flex-col items-end gap-2 max-md:contents">
            {/* Masaüstünde Düzenle/Sil sekme çubuğunun sağında (aşağıda); bu kopya yalnız telefonda. */}
            <div className="flex gap-2 max-md:absolute max-md:right-0 max-md:top-0 md:hidden">
              <Link href={`/kokpit/dava-dosyalari/${id}/duzenle`}>
                <Dugme varyant="ikincil" className="!px-3 !py-1 !text-xs md:!px-4 md:!py-2 md:!text-sm">Düzenle</Dugme>
              </Link>
              {silmeYetkisiVar && (
                <DavaDosyasiSilmeButonu dosyaId={id} sonrasindaYonlendir="/kokpit/dava-dosyalari" boyut="kompakt" />
              )}
            </div>
            <div className="max-md:basis-full">
            <BakiyeUyariOzeti
              ton={bakiyeEtiketleri.some((e) => !e.artiMi) ? "eksik" : bakiyeEtiketleri.length > 0 ? "arti" : "notr"}
              ozet={(() => {
                const eksikler = bakiyeEtiketleri.filter((e) => !e.artiMi);
                const artilar = bakiyeEtiketleri.filter((e) => e.artiMi);
                const parcalar: string[] = [];
                if (eksikler.length > 0) {
                  parcalar.push(`${eksikler.length} eksi bakiye · ${paraFormatlayici.format(eksikler.reduce((t, e) => t + Math.abs(e.tutar), 0))}`);
                }
                if (artilar.length > 0) parcalar.push(`${artilar.length} artı bakiye`);
                if (istenenOzet && eksikler.some((e) => !e.karsiTarafMi)) parcalar.push("istendi");
                if (parcalar.length === 0 && agacNet !== null) parcalar.push(`Alt dosyalar dahil net: ${paraFormatlayici.format(agacNet)}`);
                return parcalar.join(" · ") || "Bakiye ayrıntısı";
              })()}
            >
              {([true, false] as const).map((arti) => {
                const grup = bakiyeEtiketleri.filter((e) => e.artiMi === arti);
                if (grup.length === 0) return null;
                return (
                  <div
                    key={String(arti)}
                    className={`w-full rounded-xl border px-3 py-1.5 md:w-auto md:min-w-[15rem] ${arti ? "border-[#32d74b]/25 bg-[#32d74b]/10" : "border-[#ff7a70]/25 bg-[#ff7a70]/10"}`}
                  >
                    <p className={`text-xs font-bold uppercase tracking-wider ${arti ? "text-[#32d74b]" : "text-[#ff7a70]"}`}>
                      {arti ? "Artı bakiye veren hesaplar" : "Eksi bakiye veren hesaplar"}
                    </p>
                    <ul className="m-0 list-none space-y-0.5 p-0">
                      {grup.map((e) => (
                        <li
                          key={e.hesapId}
                          title={e.iadeMi ? "Müvekkile geri ödenmesi gereken tutar. İade yapılınca 109 hesabına 'İade edildi' kaydı girin; görev kendiliğinden kapanır." : e.karsiParaMi ? "Karşı taraftan gelen ve henüz bir hesaba aktarılmamış para." : e.karsiTarafMi ? (e.artiMi ? "Karşı tarafın bu hesapta fazla ödediği tutar." : "Karşı taraftan (borçludan) tahsil edilmesi gereken tutar.") : e.artiMi ? "Müvekkil adına dosyada duran para: dosya için kullanılabilir, başka hesaba mahsup yapılabilir ya da müvekkile iade edilir." : "Müvekkilden istenmesi gereken tutar."}
                          className={`flex items-baseline justify-between gap-4 text-sm ${arti ? "text-[#32d74b]" : "text-[#ff7a70]"}`}
                        >
                          <span className="min-w-0 truncate">
                            {e.ad}
                            {(e.karsiParaMi || e.karsiTarafMi) && <span className="ml-1 text-xs opacity-70">(karşı taraf)</span>}
                            {e.iadeMi && <span className="ml-1 text-xs opacity-70">(müvekkile iade)</span>}
                            {e.iadeMi && <span className="ml-1 text-xs opacity-70">(müvekkile iade)</span>}
                          </span>
                          <b className="shrink-0 tabular-nums">{paraFormatlayici.format(Math.abs(e.tutar))}</b>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
              {istenenOzet && bakiyeEtiketleri.some((e) => !e.artiMi && !e.karsiTarafMi) && (
                <span className="rounded-full bg-[#ffd60a]/15 px-2.5 py-0.5 text-xs font-medium text-[#ffd60a]">
                  Müvekkilden istendi: {istenenOzet.sonucTarihi ? tarihFormatlayici.format(istenenOzet.sonucTarihi) : ""} · {YOL_ADLARI[istenenOzet.yol ?? ""] ?? "yol belirtilmedi"} · {paraFormatlayici.format(istenenOzet.toplam)}
                </span>
              )}
              {agacNet !== null && (
                <span className="whitespace-nowrap rounded-full bg-white/[0.08] px-2.5 py-0.5 text-xs font-medium text-white/90">
                  Alt dosyalar dahil net: {paraFormatlayici.format(agacNet)}
                </span>
              )}
            </BakiyeUyariOzeti>
            </div>
          </div>
        </div>
      </KunyeSeridi>

      <DosyaBirlikteUyarisi dosyaId={id} />
      <TeyitBekleyenOdemeUyarisi dosyaId={id} />

      <DavaDosyasiSekmeleri dosyaId={id} aktif={aktifSekme}
        eylemler={
          <>
            <Link href={`/kokpit/dava-dosyalari/${id}/duzenle`}>
              <Dugme varyant="birincil" className="gap-1.5 !px-4 !py-1.5 !text-sm font-semibold shadow-md"><span aria-hidden>✎</span> Düzenle</Dugme>
            </Link>
            {silmeYetkisiVar && (
              <DavaDosyasiSilmeButonu dosyaId={id} sonrasindaYonlendir="/kokpit/dava-dosyalari" boyut="kompakt" />
            )}
          </>
        }
        kimlik={`${kokpitNoGoster(dosya)}${dosya.birimAdi ? ` · ${dosya.birimAdi}` : ""}${dosya.dosyaNo ? ` · ${dosya.dosyaNo}` : ""}${dosya.ekNumaralar.map((n) => ` · ek: ${n.dosyaNo}`).join("")}`}
        taraflar={`Müvekkil ${dosya.muvekkiller.map((m) => m.musteri.adSoyadUnvan).join(", ") || dosya.cmkEki?.muvekkilAdi || "—"} · Karşı Taraf ${dosya.karsiTaraflar.map((kt) => kt.karsiTaraf.ad).join(", ") || "—"} · Konu ${dosya.hukukiIliskiTuru?.etiket ?? (dosya.davaKonusu || dosya.konu)}`}
      />

      <DosyaBilgileriKabugu
        varsayilanAcik={aktifSekme !== "ekonomi"}
        panel={
          <>
          {(torbaMi || !dosya.uyusmazlikGrubu) && kumeKurma && (
            <KumesizKart buDosyaId={id} buDosyaEtiketi={kokpitNoGoster(dosya)} veri={kumeKurma} />
          )}
          {dosya.uyusmazlikGrubu && !torbaMi && (
            <KumeKarti
              grupId={dosya.uyusmazlikGrubu.id}
              grupAdi={dosya.uyusmazlikGrubu.ad}
              liderId={dosya.uyusmazlikGrubu.liderDosyaId}
              ekonomiModu={dosya.uyusmazlikGrubu.ekonomiModu}
              buDosyaId={id}
              adaylar={kumeAdaylari}
              uyeler={dosya.uyusmazlikGrubu.dosyalar.map((u) => ({ id: u.id, no: kokpitNoGoster(u), ad: u.konu || u.dosyaNo || "—" }))}
              gecmis={dosya.uyusmazlikGrubu.liderGecmisi.map((g) => {
                const ad = (x: string | null) => {
                  const u = dosya.uyusmazlikGrubu!.dosyalar.find((d) => d.id === x);
                  return u ? kokpitNoGoster(u) : "seçim yok";
                };
                return { metin: `${g.tarih.toLocaleString("tr-TR")} · ${g.kullaniciAdi} · ${g.not ?? `${ad(g.eskiLiderId)} → ${ad(g.yeniLiderId)}`}` };
              })}
            />
          )}
          <VitrinListesi ogeler={vitrinOgeleri} etkin={vitrinEtkin} kaynak={vitrinKaynak} yonetici={Boolean(kullanici && kullanici.rol === "YONETICI")} />
          <dl className="border-t border-white/10 pt-3 text-sm empty:hidden">
            {bakiyeEtiketleri.length > 0 && (
              <div>
                <dt className="mb-1 text-[11px] font-medium uppercase tracking-wider text-white/45">Bakiye</dt>
                <dd className="space-y-1">
                  {bakiyeEtiketleri.map((e) => (
                    <p key={e.hesapId} className={`flex justify-between gap-3 ${e.artiMi ? "text-[#32d74b]" : "text-[#ff7a70]"}`}>
                      <span className="min-w-0 truncate">{e.ad}</span>
                      <b className="tabular-nums">{paraFormatlayici.format(Math.abs(e.tutar))}</b>
                    </p>
                  ))}
                </dd>
              </div>
            )}
          </dl>
          </>
        }
      >
      {aktifSekme === "evrak" ? (
        <EvrakPaneli dosyaId={id} evraklar={evrakKayitlari} hedef={cmkMi ? "cmk" : "dava"} />
      ) : aktifSekme === "receteler" ? (
        <DosyaReceteleri dosyaId={id} yoneticiMi={!!kullanici && silebilirMi(kullanici.rol)} />
      ) : aktifSekme === "smm" ? (
        <DosyaSmm dosyaId={id} dosyaAd={`KP-${String(dosya.kayitNo).padStart(4, "0")}${dosya.dosyaNo ? ` · ${dosya.dosyaNo}` : ""}`} />
      ) : aktifSekme === "harcamalar" ? (
        <div className="grid grid-cols-1 items-start gap-3 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="flex min-w-0 flex-col gap-3">
            {acilis && <AcilisPaketi dosyaId={id} {...acilis} />}
            <div className="glass rounded-2xl p-4">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-base font-semibold text-white">Para Çıkışı Oluştur</h2>
                <Link href={`/kokpit/dava-dosyalari/${id}?sekme=ekonomi`} className="text-xs text-[var(--link)] hover:underline">Dosya Ekonomisi →</Link>
              </div>
              {masrafFormu ?? <p className="text-sm text-white/55">Harcama girebilmek için dosyaya önce müvekkil ekleyin.</p>}
            </div>
            {harcamaListesi.length > 0 && <HarcamaListesi dosyaId={id} satirlar={harcamaListesi} />}
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <UyapOkuyucu dosyaId={id} hedef={cmkMi ? "cmk" : "dava"} turler={harcamaTurleri} muvekkiller={dosya.muvekkiller.map((m) => m.musteri.adSoyadUnvan)} />
            <HarcamaBelgeleri dosyaId={id} hedef={cmkMi ? "cmk" : "dava"} belgeler={harcamaBelgeleri.map((b) => ({ id: b.id, ad: b.ad, tarih: b.createdAt.toLocaleDateString("tr-TR", { timeZone: "Europe/Istanbul" }) }))} />
          </div>
        </div>
      ) : aktifSekme === "notlar" ? (
        <NotlarPaneli dosyaId={id} bolumler={notBolumleri} />
      ) : aktifSekme === "tebligat" ? (
        <TebligatPaneli dosyaId={id} tebligatlar={tebligatKayitlari} karsiTaraflar={dosya.karsiTaraflar.map((kt) => kt.karsiTaraf.ad)} />
      ) : aktifSekme === "gorevler" ? (
        <div className="glass max-w-3xl rounded-2xl p-5">
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <h2 className="text-base font-semibold text-white">Dosya Görevleri</h2>
          </div>
          <p className="mb-4 text-sm text-white/55">
            Bu dosyayla ilgili her türlü iş buradan yazılır ve kişilere atanır. Burada açılan görev, ana sayfadaki Görevler ekranında da (atanan kişide) görünür.
          </p>
          <DosyaGorevleri dosyaId={id} benimId={kullanici?.kullaniciId ?? ""} kisiler={gorevKisileri} gorevler={dosyaGorevleri} />
          {dosya.hukukiMudahaleler.length > 0 && (
            <>
            <h3 className="mb-2 mt-6 text-sm font-semibold text-white/70">Avukat Şapkası işleri</h3>
            <ul className="flex flex-col gap-2">
              {dosya.hukukiMudahaleler.map((g) => (
                <li key={g.id} className="alan-hucre flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-white">{g.baslik}</p>
                    <p className="text-xs text-white/50">
                      {[g.mudahaleTuru?.etiket, g.sorumluAvukat?.adSoyad, g.sonTarih ? `Son tarih: ${tarihFormatlayici.format(g.sonTarih)}` : null]
                        .filter(Boolean)
                        .join(" · ") || "—"}
                    </p>
                  </div>
                  <span className="whitespace-nowrap rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs text-[#8fb4e8]">
                    {({ BEKLEMEDE: "Beklemede", DEVAM_EDIYOR: "Devam ediyor", TAMAMLANDI: "Tamamlandı", IPTAL_EDILDI: "İptal" } as Record<string, string>)[g.durum]}
                  </span>
                </li>
              ))}
            </ul>
            </>
          )}
        </div>
      ) : aktifSekme === "genel" ? (
        <div className="genel-sade">
          <KapakYerlesimi
            kayitli={kapakYerlesimi.dizi}
            kaynak={kapakYerlesimi.kaynak}
            yonetici={Boolean(kullanici && kullanici.rol === "YONETICI")}
            parcalar={[
{ anahtar: "asama", ad: "Aşama", genis: true, icerik: (
<div style={{ "--kart-renk": "#4da3ff" } as React.CSSProperties}>
          <AkisSecimi
            dosyaId={id}
            turler={dosyaTurleri.map((t) => ({ id: t.id, kod: t.kod, etiket: t.etiket }))}
            turId={dosya.turId}
            akislar={akisListeleri.map((l) => ({ anahtar: l.anahtar, ad: akisAdi(l) }))}
            akis={akis}
            varsayilanMi={akisBelirle(null, dosya.tur?.kod ?? null, akisListeleri) === akis}
            yonetici={silmeYetkisiVar}
          />
          {!yargilamaMi ? (
            <>
            {kullanici?.rol === "YONETICI" && <AsamaRenkAyari asamalar={akisAsamalari.map((a) => ({ kod: a.kod, etiket: a.etiket }))} renkler={asamaRenkleri} />}
            <AkisBandi
              key={akis}
              dosyaId={id}
              akis={akis}
              baslik={akisListesi ? akisAdi(akisListesi) : "Dosya akışı"}
              asamalar={akisAsamalari}
              seciliId={dosya.durumKoduId}
              veri={
                ihtarGonderimi
                  ? {
                      ...ihtarGonderimi,
                      gonderimTarihi: ihtarGonderimi.gonderimTarihi?.toISOString().slice(0, 10) ?? null,
                      tebligTarihi: ihtarGonderimi.tebligTarihi?.toISOString().slice(0, 10) ?? null,
                    }
                  : null
              }
              gecmis={Array.isArray(dosya.akisGecmisi) ? (dosya.akisGecmisi as unknown as AkisIzi[]) : []}
              karsiTaraflar={dosya.karsiTaraflar.map((kt) => kt.karsiTaraf.ad)}
              avukatlar={
                dosya.sorumluAvukat && !vekilAdaylari.some((a) => a.id === dosya.sorumluAvukat!.id)
                  ? [...vekilAdaylari, { id: dosya.sorumluAvukat.id, adSoyad: dosya.sorumluAvukat.adSoyad }]
                  : vekilAdaylari
              }
              sorumluId={dosya.sorumluAvukatId}
              yonetici={silmeYetkisiVar}
              acikGorevler={akisGorevleri.map((g) => g.kaynak?.split(":")[2] ?? "")}
              bugun={new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date())}
              renkler={asamaRenkleri}
            />
            </>
          ) : (
            <>
            {kullanici?.rol === "YONETICI" && <AsamaRenkAyari asamalar={durumKodlari.filter((d) => d.kod !== "yargilamanin_yenilenmesi" && d.kod !== "diger").map((d) => ({ kod: d.kod, etiket: d.etiket }))} renkler={asamaRenkleri} />}
            <DosyaDurumBandi
              dosyaId={id}
              secenekler={durumKodlari.map((d) => ({ id: d.id, etiket: d.etiket, kod: d.kod }))}
              seciliId={dosya.durumKoduId}
              gidisSayisi={dosya.durumGidisSayisi}
              digerAdi={dosya.durumDiger}
              turGecmisi={Array.isArray(dosya.durumTurGecmisi) ? (dosya.durumTurGecmisi as unknown as DurumTuruKaydi[]) : []}
              renkler={asamaRenkleri}
            />
            <GorevsizlikKarti
              dosyaId={id}
              gecmis={Array.isArray(dosya.birimGecmisi) ? (dosya.birimGecmisi as unknown as BirimGecmisKaydi[]) : []}
              birimAdi={dosya.birimAdi}
              dosyaNo={dosya.dosyaNo}
              birimler={birimKatalogu}
            />
            </>
          )}
</div>
) },
{ anahtar: "durusma", ad: "Duruşma Günü", icerik: (
<div>
              <DurusmaHizliGiris dosyaId={id} durusmaTarihi={dosya.durusmaTarihi?.toISOString() ?? null} />
</div>
) },
{ anahtar: "kunye", ad: "Künye", icerik: (
<div style={{ "--kart-renk": "#4da3ff" } as React.CSSProperties}>
            <DuzenlenebilirKart
              duz
              etiketOnEki="dosya-detay.kunye"
              varsayilanBaslik="Künye"
              etiketler={etiketler}
              alanlar={kunyeAlanlari}
              satirAlti={satirAlti}
              satirEkle={satirEkle(kunyeAlanlari.map((a) => a.anahtar))}
              etiketDuzenleyebilir={etiketDuzenleyebilir}
              onKaydet={dosyaAlanlariniGuncelle.bind(null, id)}
            />
</div>
) },
{ anahtar: "icerik", ad: "İçerik", icerik: (
<div style={{ "--kart-renk": "#f2b04c" } as React.CSSProperties}>
            <DuzenlenebilirKart
              duz
              etiketOnEki="dosya-detay.icerik"
              varsayilanBaslik="İçerik"
              etiketler={etiketler}
              alanlar={icerikAlanlari}
              satirAlti={satirAlti}
              satirEkle={satirEkle(icerikAlanlari.map((a) => a.anahtar))}
              etiketDuzenleyebilir={etiketDuzenleyebilir}
              onKaydet={dosyaAlanlariniGuncelle.bind(null, id)}
            />
</div>
) },
...(talepMaddeleri.length > 0 ? [{ anahtar: "talep", ad: "Talep kalemleri", icerik: (
<div style={{ "--kart-renk": "#32d74b" } as React.CSSProperties}>
              <FormKarti baslik={dEtiket.kalemKarti}>
                <TalepKalemleriPaneli icraMi={icraMi} dosyaId={id} maddeler={talepMaddeleri} baslangic={talepEkstralari} kalemTurleri={talepKalemTurleri} artisTurleri={talepArtisTurleri} kalemOnerileri={talepKalemOnerileri} duzenleyebilir={etiketDuzenleyebilir} />
              </FormKarti>
</div>
) }] : []),
...(cmkMi ? [{ anahtar: "cmk", ad: "CMK Bilgileri", icerik: (
<div style={{ "--kart-renk": "#e5373d" } as React.CSSProperties}>
              <CMKEkModulu dosyaId={id} ek={dosya.cmkEki} kisiler={cmkNufusKisileri} />
</div>
) }] : []),
{ anahtar: "vekil", ad: "Vekil Bilgileri", icerik: (
<div style={{ "--kart-renk": "#b48cff" } as React.CSSProperties}>
<details className="group min-w-0" style={{ "--kart-renk": "#b48cff" } as React.CSSProperties}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 border-t border-white/10 px-1 py-3 text-sm font-semibold text-white/85 hover:text-white">
              <span>Vekil Bilgileri</span>
              <span className="min-w-0 truncate text-xs font-normal text-white/50">
                Sorumlu: {dosya.sorumluAvukat?.adSoyad ?? "Atanmadı"} <span aria-hidden className="ml-1 inline-block transition-transform group-open:rotate-90">›</span>
              </span>
            </summary>
            <FormKarti baslik="Vekil Bilgileri">
              <VekilPaneli
                dosyaId={id}
                avukatlar={
                  dosya.sorumluAvukat && !vekilAdaylari.some((a) => a.id === dosya.sorumluAvukat!.id)
                    ? [...vekilAdaylari, { id: dosya.sorumluAvukat.id, adSoyad: dosya.sorumluAvukat.adSoyad }]
                    : vekilAdaylari
                }
                sorumluAvukatId={dosya.sorumluAvukatId}
                uyapVekilIdleri={dosya.uyapVekilleri.flatMap((v) => (v.kullaniciId ? [v.kullaniciId] : []))}
                disAvukatlar={calisilanAvukatlar}
                disVekilIdleri={dosya.uyapVekilleri.flatMap((v) => (v.calisilanAvukatId ? [v.calisilanAvukatId] : []))}
              />
            </FormKarti>
          </details>
</div>
) },
...(dosya.altDosyalar.length > 0 || dosya.anaDosya || dosya.bagliOlduguDosya ? [{ anahtar: "agac", ad: "Dosya Ağacı", icerik: (
<div style={{ "--kart-renk": "#2ec4b6" } as React.CSSProperties}>
<details hidden={!(dosya.altDosyalar.length > 0 || dosya.anaDosya || dosya.bagliOlduguDosya)} open={dosya.altDosyalar.length > 0 || Boolean(dosya.anaDosya) || Boolean(dosya.bagliOlduguDosya)} className="group min-w-0" style={{ "--kart-renk": "#2ec4b6" } as React.CSSProperties}>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 border-t border-white/10 px-1 py-3 text-sm font-semibold text-white/85 hover:text-white">
              <span>Dosya Ağacı (eski düzen, kümeye geçecek)</span>
              <span className="text-xs font-normal text-white/50">
                {dosya.altDosyalar.length > 0 ? `${dosya.altDosyalar.length} alt dosya` : "bağlı dosya yok"} <span aria-hidden className="ml-1 inline-block transition-transform group-open:rotate-90">›</span>
              </span>
            </summary>
            <DuzenlenebilirKart
              etiketOnEki="dosya-detay.dosya-agaci"
              varsayilanBaslik="Dosya Ağacı"
              etiketler={etiketler}
              alanlar={agacAlanlari}
              etiketDuzenleyebilir={etiketDuzenleyebilir}
            >
              <DosyaBaglayici
                dosyaId={id}
                mevcutAnaDosyaId={dosya.anaDosyaId}
                bagliOlduguDosya={
                  dosya.bagliOlduguDosya
                    ? {
                        id: dosya.bagliOlduguDosya.id,
                        etiket: [dosya.bagliOlduguDosya.dosyaNo, dosya.bagliOlduguDosya.konu]
                          .filter(Boolean)
                          .join(" · "),
                      }
                    : null
                }
                adaylar={anaDosyaAdaylari}
              />
            </DuzenlenebilirKart>
          </details>
</div>
) }] : []),
{ anahtar: "ozel", ad: "Eklediğim paneller", icerik: (
<div>
            <GenelOzelPaneller dosyaId={id} turKodu={dosya.tur?.kod ?? null} yonetici={Boolean(kullanici && kullanici.rol === "YONETICI")} paneller={ozelPaneller.filter((p) => !p.ad.startsWith(SATIR_PANEL_ONEKI))} />
</div>
) },
{ anahtar: "ilgili", ad: "İlgili Kişiler", icerik: (
<div>
<IlgiliKisilerKarti dosyaId={id} />
</div>
) },
            ]}
          />

          {dosya.baglananDosyalar.length > 0 && (
            <div className="mb-8">
              <h2 className="mb-3 text-lg font-semibold tracking-tight text-white">
                Bu Dosyaya Bağlı Dosyalar
              </h2>
              <div className="flex flex-col gap-2">
                {dosya.baglananDosyalar.map((bagli) => (
                  <Link
                    key={bagli.id}
                    href={`/kokpit/dava-dosyalari/${bagli.id}`}
                    className="glass rounded-xl px-4 py-2.5 text-sm text-white/85 hover:bg-white/[0.06] hover:text-[#6db8ff]"
                  >
                    {bagli.dosyaNo ? `${bagli.dosyaNo} — ` : ""}
                    {bagli.konu}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        musteriId ? (
          <EkonomiPaneli
            kapsam={{ musteriId, dosyaId: id }}
            alt={alt ?? "ozet"}
            hrefYaz={({ alt: a }) => `/kokpit/dava-dosyalari/${id}?sekme=ekonomi&alt=${a ?? "ozet"}`}
            silmeYetkisiVar={ekonomiYetkisiVar}
          />
        ) : (
          <p className="text-sm text-white/55">Ekonomi için dosyaya bir müvekkil bağlanmalıdır.</p>
        )
      )}
      </DosyaBilgileriKabugu>
    </div>
  );

  return sayfa;
}
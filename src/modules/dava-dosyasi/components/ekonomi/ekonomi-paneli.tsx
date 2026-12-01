import { Fragment } from "react";
import Link from "next/link";
import { Dugme } from "@/core/ui/button";
import { OnayliButon } from "@/core/ui/onayli-buton";
import { Girdi, Secim } from "@/core/ui/form";
import { GonderButonu } from "@/core/ui/gonder-butonu";
import { SecenekDuzenleyiciPenceresi } from "@/core/secenek/secenek-duzenleyici-penceresi";
import { MasrafFormu } from "@/modules/dava-dosyasi/components/masraf-formu";
import { MasrafListesi } from "@/modules/dava-dosyasi/components/masraf-listesi";
import { AdliBirimHareketFormu } from "@/modules/dava-dosyasi/components/adli-birim-hareket-formu";
import { KarsiTarafAlacagiFormu } from "@/modules/dava-dosyasi/components/karsi-taraf-alacagi-formu";
import { Defter } from "@/modules/dava-dosyasi/components/ekonomi/defter";
import { MusteriEkstresi } from "@/modules/dava-dosyasi/components/ekonomi/musteri-ekstresi";
import { GenelHesapOzeti } from "@/modules/dava-dosyasi/components/ekonomi/genel-hesap-ozeti";
import { DosyaNotlari } from "@/modules/dava-dosyasi/components/ekonomi/dosya-notlari";
import { AcilirHesapSatiri } from "@/modules/dava-dosyasi/components/ekonomi/acilir-hesap-satiri";
import {
  BorcFormu,
  DosyalarArasiVirmanFormu,
  VirmanFormu,
  type DosyaSecenegi,
} from "@/modules/dava-dosyasi/components/ekonomi/formlar";
import { adliyeDefteri, borcluDefteri } from "@/modules/dava-dosyasi/lib/cari-defter";
import type { DefterSatiri } from "@/modules/dava-dosyasi/lib/cari-sistem";
import {
  hesapDefteri,
  hesaplariGetir,
  kapsamOzeti,
  muvekkilDosyalari,
  secenekListesiTumDegerlerle,
  type Kapsam,
} from "@/modules/dava-dosyasi/lib/cari-sistem";
import {
  borcEkle,
  dosyalarArasiVirman,
  hesapGuncelle,
  hesapAktifligiDegistir,
  hesapEkle,
  hesapSil,
  dosyaEkonomiDurumuDegistir,
  masrafEkle,
  odemeEkle,
  karsiOdemeEkle,
  karsiTopluTasnif,
  karsiVirmanYap,
  virmanYapSonuclu,
  dagitimYap,
  topluTasnif,
  virmanYap,
} from "@/modules/dava-dosyasi/lib/cari-sistem-actions";
import { adliBirimHareketiEkle, karsiTarafAlacagiEkle } from "@/modules/dava-dosyasi/lib/actions";
import { prisma } from "@/core/db/prisma";
import { secenekleriGetir } from "@/core/secenek/secenek-service";
import { OdemeFormu } from "@/modules/dava-dosyasi/components/ekonomi/odeme-formu";
import { TopluTasnifFormu } from "@/modules/dava-dosyasi/components/ekonomi/toplu-tasnif-formu";
import { DosyaSecimi } from "@/modules/dava-dosyasi/components/ekonomi/dosya-secimi";
import { CariHesapGezgini, type GezginGrup, type GezginHesap } from "@/modules/dava-dosyasi/components/ekonomi/cari-hesap-gezgini";
import { BURO_SAHIBI, CARI_GORUNUM_ANAHTARI, cariGorunumCozumle } from "@/modules/dava-dosyasi/lib/cari-gorunum";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { sistemYoneticisiMi } from "@/core/auth/yetki";
import { AnlasmaSekmesi } from "@/modules/dava-dosyasi/components/ekonomi/anlasma-sekmesi";

const para = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const paraYaz = para;

// Hesap sekmesi rozeti rengi: KIRMIZI = bize odenmesi gereken (borclu / alacagimiz var), YESIL = bizde duran para ya da fazla odeme (alacakli taraf onlar).
// Normal hesapta bakiye = Borc - Alacak (+ : kalan borc, - : fazla odeme); Para Trafigi ve adliyede tutulan hesaplarda bakiye = Alacak - Borc (+ : orada duran para).
const rozetRengiBul = (h: { paraHesabiMi: boolean; tutulanHesapMi: boolean }, bakiye: number): "kirmizi" | "yesil" =>
  h.paraHesabiMi || h.tutulanHesapMi ? (bakiye > 0 ? "yesil" : "kirmizi") : bakiye > 0 ? "kirmizi" : "yesil";
const bakiyeRenk = (b: number) => (b > 0 ? "text-[#ff7a70]" : b < 0 ? "text-[#32d74b]" : "text-white/60");
const Bakiye = ({ b }: { b: number }) => <span className={bakiyeRenk(b)}>{para.format(b)}</span>;

// "Bu muvekkil bize hangi cari turden ne kadar borclu / bizden ne kadar alacakli?"
// sorusunun tek bakista cevabi: her hesap icin tek satirlik durum karti.
// Kisa panel basligi; uzun aciklama yalnizca ustune gelince (hover/odak) acilir.
function PanelBasligi({ baslik, ipucu }: { baslik: string; ipucu: string }) {
  return (
    <h3 className="group relative mb-2 mt-6 flex w-fit items-center gap-2 text-sm font-semibold text-white">
      {baslik}
      <span tabIndex={0} aria-label={ipucu} className="cursor-help rounded-full border border-white/25 px-1.5 text-[10px] font-normal text-white/50">
        ?
      </span>
      <span
        role="tooltip"
        className="pointer-events-none absolute left-0 top-full z-40 mt-1 hidden w-[28rem] max-w-[80vw] rounded-xl border border-white/15 bg-[#10151f] p-3 text-xs font-normal leading-relaxed text-white/75 shadow-xl group-hover:block group-focus-within:block"
      >
        {ipucu}
      </span>
    </h3>
  );
}

// Cari hesap bakiyesi tek kuralla gösterilir: EKSİ = müvekkil bize borçlu, ARTI = müvekkil bizden alacaklı.
// (Para Trafiği ve adliyede tutulan hesaplarda kayıtlı bakiye zaten alacak − borçtur; diğerlerinde borç − alacak olduğundan ters çevrilir.)
function isaretliBakiye(h: { bakiye: number; paraHesabiMi: boolean; tutulanHesapMi: boolean }) {
  return Math.round((h.paraHesabiMi || h.tutulanHesapMi ? h.bakiye : -h.bakiye) * 100) / 100 + 0;
}
function bakiyeYaz(b: number) {
  return (b > 0.001 ? "+" : "") + paraYaz.format(b);
}
function bakiyeRengi(b: number) {
  return b < -0.001 ? "text-[#ff7a70]" : b > 0.001 ? "text-[#32d74b]" : "text-white/50";
}
function bakiyeAcikla(b: number) {
  return b < -0.001 ? "Müvekkil bize borçlu" : b > 0.001 ? "Müvekkil bizden alacaklı" : "Bakiye yok";
}

function DurumSeridi({
  ozet,
  hrefYaz,
  havuzBakiyesi,
  paraHesapNo,
}: {
  ozet: Awaited<ReturnType<typeof kapsamOzeti>>;
  hrefYaz: (p: { sayfa?: string; alt?: string }) => string;
  havuzBakiyesi?: number;
  paraHesapNo?: number;
}) {
  const gosterilecek = ozet.hesaplar.filter((h) => !h.paraHesabiMi && !h.tutulanHesapMi && h.grup === "MUVEKKIL" && (h.borc !== 0 || h.alacak !== 0 || /akdi vekalet|harcama|avans/i.test(h.ad)));
  const tutulanlar = ozet.hesaplar.filter((h) => h.tutulanHesapMi && (h.borc !== 0 || h.alacak !== 0));
  const para = ozet.hesaplar.find((h) => h.paraHesabiMi);
  return (
    <div className="mb-5">
      {havuzBakiyesi !== undefined && havuzBakiyesi > 0 && (
        <Link
          href={hrefYaz({ alt: String(paraHesapNo ?? 101) })}
          className="mb-3 block rounded-xl border border-[#6db8ff]/40 bg-[#6db8ff]/[0.07] px-4 py-3 text-sm text-white/85 hover:bg-[#6db8ff]/[0.12]"
        >
          Müvekkilin havuzunda dosyaya aktarılmamış <b className="text-[#6db8ff]">{paraYaz.format(havuzBakiyesi)}</b> bekleyen para var.
          Bu dosyaya aktarmak için <u>{paraHesapNo ?? 101} - Para Trafiği</u> sekmesinden mahsup yapın →
        </Link>
      )}
      <div className="grid grid-cols-2 items-start gap-2 md:grid-cols-4">
        {gosterilecek.map((h) => (
          <Link
            key={h.hesapId}
            href={hrefYaz({ alt: String(h.no) })}
            className={`rounded-xl border p-3 transition-colors hover:bg-white/[0.05] ${
              h.bakiye > 0 ? "border-[#ff7a70]/30" : h.bakiye < 0 ? "border-[#32d74b]/30" : "border-white/10"
            }`}
          >
            <p className="text-xs text-white/50">
              {h.no} - {h.ad}
            </p>
            <p className={`mt-0.5 text-base font-semibold ${bakiyeRengi(isaretliBakiye(h))}`}>{bakiyeYaz(isaretliBakiye(h))}</p>
            <p className="text-[11px] text-white/45">{bakiyeAcikla(isaretliBakiye(h))}</p>
            {h.borc > 0 && (
              <div className="mt-2 border-t border-white/10 pt-2 text-[11px] text-white/55">
                <div className="mb-1.5 h-1 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-[#32d74b]" style={{ width: `${Math.min(100, Math.max(0, (h.alacak / h.borc) * 100))}%` }} />
                </div>
                <div className="flex justify-between gap-2">
                  <span>{h.masrafHesabiMi ? "Yapılan masraf" : "Borçlandırılan"}</span>
                  <span className="text-white/80">{paraYaz.format(h.borc)}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Ödenen</span>
                  <span className="text-[#32d74b]">{paraYaz.format(h.alacak)}</span>
                </div>
              </div>
            )}
          </Link>
        ))}
        {tutulanlar.map((h) => (
          <Link
            key={h.hesapId}
            href={hrefYaz({ alt: String(h.no) })}
            className="rounded-xl border border-[#ffb340]/30 p-3 transition-colors hover:bg-white/[0.05]"
          >
            <p className="text-xs text-white/50">
              {h.no} - {h.ad}
            </p>
            <p className={`mt-0.5 text-base font-semibold ${bakiyeRengi(h.bakiye)}`}>{bakiyeYaz(h.bakiye)}</p>
            <p className="text-[11px] text-white/45">{bakiyeAcikla(h.bakiye)}</p>
          </Link>
        ))}
        {para && (
          <Link
            href={hrefYaz({ alt: String(para.no) })}
            className="rounded-xl border border-[#6db8ff]/30 p-3 transition-colors hover:bg-white/[0.05]"
          >
            <p className="text-xs text-white/50">
              {para.no} - {para.ad}
            </p>
            <p className={`mt-0.5 text-base font-semibold ${bakiyeRengi(ozet.paraBakiyesi)}`}>{bakiyeYaz(ozet.paraBakiyesi)}</p>
            <p className="text-[11px] text-white/45">{bakiyeAcikla(ozet.paraBakiyesi)}</p>
          </Link>
        )}
      </div>
    </div>
  );
}

export type SayfaSekmesi = { anahtar: string; etiket: string; baslik?: string };

// Muvekkil + Dosya Ekonomisi paneli. AYNI bilesen iki duzeyde kullanilir:
//  - kapsam.dosyaId yoksa: MUVEKKIL ANA EKONOMISI (tum dosyalarin toplu dokumu),
//  - kapsam.dosyaId varsa: o dosyanin kendi cari hesaplari.
// Ustte cari hesap sekmeleri (100 Para Trafigi, 101 Akdi Vekalet...), istenirse
// altta Excel sayfa sekmeleri gibi "Genel + her dosya" gezinmesi.
export async function EkonomiPaneli({
  kapsam,
  alt,
  hrefYaz,
  silmeYetkisiVar,
  sayfaSekmeleri,
  aktifSayfa,
}: {
  kapsam: Kapsam;
  alt: string;
  hrefYaz: (p: { sayfa?: string; alt?: string }) => string;
  silmeYetkisiVar: boolean;
  sayfaSekmeleri?: SayfaSekmesi[];
  aktifSayfa?: string;
}) {
  const musteriDuzeyi = !kapsam.dosyaId;
  const [hesaplar, ozet, dosyalar] = await Promise.all([
    hesaplariGetir(silmeYetkisiVar),
    kapsamOzeti(kapsam),
    muvekkilDosyalari(kapsam.musteriId),
  ]);
  // Dosya ekraninda: muvekkilin henuz dosyalara aktarilmamis havuz parasi
  const havuzBakiyesi = kapsam.dosyaId ? (await kapsamOzeti({ musteriId: kapsam.musteriId })).paraBakiyesi : undefined;
  // Ekonomi disi tutulan dosyalar: dosya ekraninda uyari, muvekkil ekraninda sayac
  const dosyaDisiMi = kapsam.dosyaId
    ? ((await prisma.davaDosyasi.findUnique({ where: { id: kapsam.dosyaId }, select: { ekonomiDisi: true } }))?.ekonomiDisi ?? false)
    : false;
  const disindakiSayisi = musteriDuzeyi
    ? await prisma.davaDosyasi.count({ where: { muvekkiller: { some: { musteriId: kapsam.musteriId } }, ekonomiDisi: true } })
    : 0;
  const aktifHesaplar = hesaplar.filter((h) => h.aktifMi);
  // Eski baglantilar (alt=borclu) yeni 201 Para Trafigi sekmesine gider.
  const altNorm = alt === "borclu" ? "201" : alt;
  const seciliHesap = aktifHesaplar.find((h) => String(h.no) === altNorm);
  const aktif = seciliHesap
    ? String(seciliHesap.no)
    : alt === "anlasma"
      ? "anlasma"
      : alt === "not" && kapsam.dosyaId
      ? "not"
      : alt === "dosyalar" && musteriDuzeyi
      ? "dosyalar"
      : alt === "yonet" && silmeYetkisiVar
        ? "yonet"
        : ["adliye", "ozet200", "ozet300", "ekstre"].includes(alt)
          ? alt
          : "ozet100";
  const ozetOf = (hesapId: string) => ozet.hesaplar.find((o) => o.hesapId === hesapId);
  // Akdi Vekalet'e ALACAK (virman / odeme) yazilmis ama BORC (vekalet ucreti) kaydi yoksa ya da eksikse uyar.
  const vekaletUyarilari = kapsam.dosyaId
    ? ozet.hesaplar.filter(
        (h) => /akdi vekalet/i.test(h.ad) && !h.paraHesabiMi && !h.tutulanHesapMi && h.alacak > 0.001 && h.borc < h.alacak - 0.001,
      )
    : [];
  const buDosya = kapsam.dosyaId ? dosyalar.find((d) => d.id === kapsam.dosyaId) : undefined;
  const dosyaSecenekleri: DosyaSecenegi[] = dosyalar.map((d) => ({ id: d.id, etiket: d.etiket, ayrinti: d.ayrinti }));

  // Cari hesaplar gezgini (istemci bileseni) icin duz veri + gorunum tercihi (kisisel > buro varsayilani > kod varsayilani).
  const gezginHesabi = (h: (typeof aktifHesaplar)[number]): GezginHesap => {
    const o = ozetOf(h.id);
    const b = o?.bakiye ?? 0;
    return {
      anahtar: String(h.no),
      no: h.no,
      ad: h.ad,
      href: hrefYaz({ alt: String(h.no) }),
      borc: o?.borc ?? 0,
      alacak: o?.alacak ?? 0,
      bakiye: Math.abs(b),
      renk: b !== 0 ? rozetRengiBul(h, b) : undefined,
      bos: !o || (o.borc === 0 && o.alacak === 0),
    };
  };
  const gezginGrubu = (kod: GezginGrup["kod"], no: number, ad: string, grup: string, ek: GezginHesap[] = []): GezginGrup => ({
    kod,
    no,
    ad,
    ozetAnahtar: `ozet${no}`,
    ozetAd: `${ad} Özeti`,
    ozetHref: hrefYaz({ alt: `ozet${no}` }),
    hesaplar: [...ek, ...aktifHesaplar.filter((h) => h.grup === grup).map(gezginHesabi)],
  });
  const gezginGruplari: GezginGrup[] = [
    gezginGrubu("m", 100, "Müvekkil", "MUVEKKIL"),
    gezginGrubu("k", 200, "Karşı Taraf", "BORCLU"),
    gezginGrubu("a", 300, "Adliye", "ADLIYE", [
      { anahtar: "adliye", no: 301, ad: "Para Trafiği", href: hrefYaz({ alt: "adliye" }), borc: 0, alacak: 0, bakiye: 0, bos: false },
    ]),
  ];
  const oturum = await mevcutKullanici();
  // Tercih okunamazsa (or. tablo henuz olusmadiysa) ekran varsayilan gorunumle acilir; ekonomi ekrani bu yuzden kirilmaz.
  const gorunumKayitlari = await prisma.ekranTercihi
    .findMany({ where: { anahtar: CARI_GORUNUM_ANAHTARI, sahip: { in: [BURO_SAHIBI, ...(oturum ? [oturum.kullaniciId] : [])] } } })
    .catch(() => []);
  const buroGorunumu = gorunumKayitlari.find((k) => k.sahip === BURO_SAHIBI)?.deger;
  const kisiselGorunum = gorunumKayitlari.find((k) => k.sahip === oturum?.kullaniciId)?.deger;

  // Alt menü (Genel durum / Cari hesaplar / Anlaşma / Müvekkile hesap özeti ...): hangi bölümde olduğumuz `aktif`ten türer.
  const navAktif = aktif === "ozet100" || aktif === "ekstre" ? "genel" : aktif === "anlasma" ? "anlasma" : aktif === "not" ? "not" : aktif === "dosyalar" ? "dosyalar" : aktif === "yonet" ? "yonet" : "cari";
  const paraNo = aktifHesaplar.find((h) => h.paraHesabiMi)?.no ?? 101;
  const altMenu: { anahtar: string; etiket: string; href: string; rozet?: string }[] = [
    { anahtar: "genel", etiket: "Genel durum", href: hrefYaz({ alt: "ozet100" }) },
    { anahtar: "cari", etiket: "Cari hesaplar", href: hrefYaz({ alt: String(paraNo) }), rozet: String(aktifHesaplar.length) },
    { anahtar: "anlasma", etiket: "Anlaşma", href: hrefYaz({ alt: "anlasma" }) },
    ...(musteriDuzeyi ? [{ anahtar: "dosyalar", etiket: "Dosyaları Seç", href: hrefYaz({ alt: "dosyalar" }), rozet: disindakiSayisi > 0 ? `${disindakiSayisi} dışında` : undefined }] : []),
    ...(kapsam.dosyaId ? [{ anahtar: "not", etiket: "Not", href: hrefYaz({ alt: "not" }) }] : []),
    { anahtar: "hesap-ozeti", etiket: "Müvekkile hesap özeti", href: `/kokpit/finans/musteri-iliskileri/${kapsam.musteriId}/odeme-talebi` },
    ...(silmeYetkisiVar ? [{ anahtar: "yonet", etiket: "Hesapları yönet", href: hrefYaz({ alt: "yonet" }) }] : []),
  ];
  // Bakiye şeridi: müvekkilden istenecek (eksik bakiye veren hesaplar) ve ödenen tutarlar.
  const seritHesaplari = ozet.hesaplar.filter(
    (h) => !h.paraHesabiMi && !h.tutulanHesapMi && h.grup === "MUVEKKIL" && (h.borc !== 0 || h.alacak !== 0 || /akdi vekalet|harcama|avans/i.test(h.ad)),
  );
  const seritNet = Math.round((seritHesaplari.reduce((t, h) => t + isaretliBakiye(h), 0) + ozet.paraBakiyesi) * 100) / 100 + 0;
  const seritOdenen = seritHesaplari.reduce((t, h) => t + h.alacak, 0);

  return (
    <div className="max-w-5xl rounded-2xl border border-white/10 bg-white/[0.02] p-3 md:p-5">
      {vekaletUyarilari.map((h) => (
        <div key={h.hesapId} className="mb-3 rounded-xl border-l-4 border-[#f2b04c] bg-[#f2b04c]/15 px-4 py-3 text-sm text-[#f3d9a8]">
          <b>⚠ {h.no} - {h.ad}: borç kaydı eksik.</b>{" "}
          {h.borc <= 0.001
            ? `Bu dosyaya ${para.format(h.alacak)} alacak kaydı yaptınız ama borç (vekalet ücreti) kaydı yapmadınız.`
            : `Bu dosyada alacak (${para.format(h.alacak)}) borçtan (${para.format(h.borc)}) fazla; borç kaydı eksik görünüyor.`}{" "}
          <Link href={hrefYaz({ alt: String(h.no) })} className="font-semibold underline">
            Borç kaydını gir →
          </Link>
        </div>
      ))}
      {/* Üst gezinme: Müvekkil geneli ↔ her dosyanın kendi ekonomisi (tek tık). */}
      {sayfaSekmeleri && sayfaSekmeleri.length > 1 && (
        <div className="mb-4">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/45">Hangi ekonomiyi görüyorsunuz?</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {sayfaSekmeleri.map((s) => (
              <Link
                key={s.anahtar}
                href={hrefYaz({ sayfa: s.anahtar })}
                title={s.baslik}
                className={`rounded-full border px-3.5 py-1.5 text-xs transition-colors ${
                  s.anahtar === aktifSayfa
                    ? "border-[var(--accent)] bg-[var(--accent)] font-semibold text-white"
                    : "border-white/15 text-white/70 hover:bg-white/[0.08] hover:text-white"
                }`}
              >
                {s.anahtar === "genel" ? "Müvekkil geneli (tüm dosyalar)" : s.etiket}
              </Link>
            ))}
          </div>
        </div>
      )}
      <div className="mb-3">
        {musteriDuzeyi ? (
          <>
            <h2 className="text-lg font-semibold tracking-tight text-white">Tüm dosyaların toplamı</h2>
            <p className="text-xs text-white/45">
              Müvekkilin bütün dosyalarındaki kayıtların toplamıdır. Her dosyanın kendi ekonomisi aşağıdaki kartlarda; karta tıklayarak dosyanın içine girersiniz.
            </p>
          </>
        ) : (
          <>
            <Link
              href={`/kokpit/finans/musteri-iliskileri/${kapsam.musteriId}/cari-hesap?sayfa=genel&alt=ozet`}
              className="mb-1 inline-block text-xs text-[#6db8ff] hover:underline"
            >
              ‹ Müvekkil Ekonomisi (tüm dosyalar)
            </Link>
            <h2 className="text-base font-semibold tracking-tight text-white md:text-lg">
              Dosya Ekonomisi{buDosya ? ` — ${buDosya.etiket}` : ""}
            </h2>
            <p className="text-xs text-white/45 max-md:hidden">
              {buDosya?.ayrinti ? `${buDosya.ayrinti}. ` : ""}Burada yalnızca bu dosyanın kayıtları görünür; girdiğiniz her kayıt müvekkilin toplamına da otomatik yansır.
            </p>
          </>
        )}
      </div>

      {/* Bakiye şeridi: her alt menüde görünür; "kim kime ne kadar borçlu" tek satırda. */}
      <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 text-sm">
        <span className={`font-semibold ${bakiyeRengi(seritNet)}`}>
          ● Bakiye {bakiyeYaz(seritNet)} · {bakiyeAcikla(seritNet).toLocaleLowerCase("tr-TR")}
        </span>
        <span className="text-white/55">
          ödenen <b className="font-medium tabular-nums text-white/85">{para.format(seritOdenen)}</b>
        </span>
        {havuzBakiyesi !== undefined && havuzBakiyesi > 0 && (
          <Link href={hrefYaz({ alt: String(aktifHesaplar.find((h) => h.paraHesabiMi)?.no ?? 101) })} className="text-[#6db8ff] hover:underline">
            havuzda bekleyen <b className="font-medium tabular-nums">{para.format(havuzBakiyesi)}</b> · aktar →
          </Link>
        )}
      </div>

      <nav aria-label="Ekonomi bölümleri" className="mb-4 flex gap-4 overflow-x-auto border-b border-white/[0.1] [scrollbar-width:none] md:gap-5 [&::-webkit-scrollbar]:hidden">
        {altMenu.map((m) => (
          <Link
            key={m.anahtar}
            href={m.href}
            className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 pb-2 pt-1 text-sm transition-colors ${
              m.anahtar === navAktif ? "border-[var(--link)] font-semibold text-white" : "border-transparent text-white/60 hover:text-white"
            }`}
          >
            {m.etiket}
            {m.rozet && <span className="rounded-full bg-white/10 px-1.5 text-[11px] tabular-nums text-white/70">{m.rozet}</span>}
          </Link>
        ))}
      </nav>

      {dosyaDisiMi && kapsam.dosyaId && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-3 text-sm text-white/80">
          <span>
            Bu dosya <b>ekonomi dışında</b> tutuluyor: müvekkil toplamlarına ve müvekkil ekranındaki sayfa sekmelerine girmez.
          </span>
          <form action={dosyaEkonomiDurumuDegistir.bind(null, kapsam.dosyaId, false)}>
            <GonderButonu varyant="ikincil" boyut="kompakt" bekleyenMetin="…">
              Ekonomiye Dahil Et
            </GonderButonu>
          </form>
        </div>
      )}
      {navAktif === "genel" && <DurumSeridi ozet={ozet} hrefYaz={hrefYaz} />}

      {/* Excel düzeni: en solda Genel Özet, yanında her müvekkil cari hesabı ayrı sekme (bakiye rozetiyle). */}
      {(aktif === "ozet100" || aktif === "ekstre" || seciliHesap?.grup === "MUVEKKIL") && (
        <nav aria-label="Cari hesap sekmeleri" className="mb-4 flex gap-1 overflow-x-auto border-b border-white/10 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {[
            { anahtar: "ozet100", etiket: "Genel Özet", bakiye: undefined as number | undefined },
            { anahtar: "ekstre", etiket: "Müvekkil Ekstresi", bakiye: undefined as number | undefined },
            ...aktifHesaplar
              .filter((h) => h.grup === "MUVEKKIL")
              .map((h) => {
                const o = ozetOf(h.id);
                return { anahtar: String(h.no), etiket: `${h.no} ${h.ad}`, bakiye: o ? isaretliBakiye(o) : 0 };
              }),
          ].map((t) => {
            const secili = t.anahtar === aktif;
            return (
              <Link
                key={t.anahtar}
                href={hrefYaz({ alt: t.anahtar })}
                className={`-mb-px flex shrink-0 items-center gap-1.5 rounded-t-lg border border-b-0 px-3 py-1.5 text-xs transition-colors ${
                  secili ? "border-white/20 bg-white/[0.08] font-semibold text-white" : "border-transparent text-white/60 hover:bg-white/[0.04] hover:text-white"
                }`}
              >
                {t.etiket}
                {t.bakiye !== undefined && Math.abs(t.bakiye) > 0.001 && <span className={`tabular-nums ${bakiyeRengi(t.bakiye)}`}>{bakiyeYaz(t.bakiye)}</span>}
              </Link>
            );
          })}
          <Link href={hrefYaz({ alt: "ozet200" })} className="-mb-px ml-2 shrink-0 px-3 py-1.5 text-xs text-white/45 hover:text-white">
            Karşı Taraf →
          </Link>
          <Link href={hrefYaz({ alt: "ozet300" })} className="-mb-px shrink-0 px-3 py-1.5 text-xs text-white/45 hover:text-white">
            Adliye →
          </Link>
        </nav>
      )}

      {navAktif === "cari" && seciliHesap?.grup !== "MUVEKKIL" && (
        <CariHesapGezgini
          gruplar={gezginGruplari}
          aktif={aktif}
          tercih={cariGorunumCozumle(kisiselGorunum ?? buroGorunumu)}
          kisiselMi={Boolean(kisiselGorunum)}
          buroTercihi={cariGorunumCozumle(buroGorunumu)}
          yoneticiMi={Boolean(oturum && sistemYoneticisiMi(oturum.rol))}
        />
      )}

      {aktif === "ekstre" && <MusteriEkstresi kapsam={kapsam} ozet={ozet} hesapNesneleri={aktifHesaplar} />}
      {aktif === "ozet100" && <OzetSekmesi ozet={ozet} kapsam={kapsam} dosyalar={dosyaSecenekleri} hesapNesneleri={aktifHesaplar} silmeYetkisiVar={silmeYetkisiVar} havuzBakiyesi={havuzBakiyesi} hrefYaz={hrefYaz} />}
      {seciliHesap && aktif === String(seciliHesap.no) && (
        <HesapSekmesi
          kapsam={kapsam}
          hesap={seciliHesap}
          aktifHesaplar={aktifHesaplar}
          dosyalar={dosyaSecenekleri}
          paraBakiyesi={ozet.paraBakiyesi}
          havuzBakiyesi={havuzBakiyesi}
          ozetHesaplar={ozet.hesaplar}
          silmeYetkisiVar={silmeYetkisiVar}
        />
      )}
      {seciliHesap && aktif === String(seciliHesap.no) && seciliHesap.paraHesabiMi && seciliHesap.grup === "BORCLU" && kapsam.dosyaId && (
        <details className="mt-6 rounded-2xl border border-white/10 p-4">
          <summary className="cursor-pointer text-sm text-white/70">Eski kayıtlar: karşı taraftan beklenen alacaklar ve tahsil durumu</summary>
          <div className="mt-4">
            <BorcluSekmesi dosyaId={kapsam.dosyaId} silmeYetkisiVar={silmeYetkisiVar} />
          </div>
        </details>
      )}
      {(aktif === "ozet200" || aktif === "ozet300") && (
        <GrupOzeti
          karsiTarafMi={aktif === "ozet200"}
          hesaplar={aktifHesaplar.filter((h) => h.grup === (aktif === "ozet200" ? "BORCLU" : "ADLIYE"))}
          ozetOf={ozetOf}
          hrefYaz={hrefYaz}
          defterAnahtari={aktif === "ozet200" ? "201" : "adliye"}
          defterEtiketi={aktif === "ozet200" ? "201 - Para Trafiği (Karşı Taraf)" : "301 - Para Trafiği (Adliye)"}
          kapsam={kapsam}
          aktifHesaplar={aktifHesaplar}
          dosyalar={dosyaSecenekleri}
          paraBakiyesi={ozet.paraBakiyesi}
          havuzBakiyesi={havuzBakiyesi}
          ozetHesaplar={ozet.hesaplar}
          silmeYetkisiVar={silmeYetkisiVar}
        />
      )}
      {aktif === "adliye" && kapsam.dosyaId && <AdliyeSekmesi dosyaId={kapsam.dosyaId} silmeYetkisiVar={silmeYetkisiVar} />}
      {aktif === "adliye" && !kapsam.dosyaId && (
        <p className="text-sm text-white/55">
          201 - Karşı Taraf ve 301 - Adliye para trafiği dosya bazındadır. Aşağıdaki sayfa sekmelerinden bir dosya seçin.
        </p>
      )}
      {aktif === "anlasma" && (
        <AnlasmaSekmesi musteriId={kapsam.musteriId} dosyaId={kapsam.dosyaId} silmeYetkisiVar={silmeYetkisiVar} />
      )}
      {aktif === "not" && kapsam.dosyaId && <NotSekmesi dosyaId={kapsam.dosyaId} />}
      {aktif === "dosyalar" && musteriDuzeyi && <DosyaSecimi musteriId={kapsam.musteriId} />}
      {aktif === "yonet" && <HesapYonetimi hesaplar={hesaplar} />}

    </div>
  );
}

// Dosya ekonomisi notlari: birden cok serbest yazi sekmesi, adlari yerinde degistirilir.
async function NotSekmesi({ dosyaId }: { dosyaId: string }) {
  const notlar = await prisma.dosyaEkonomiNotu.findMany({ where: { dosyaId }, orderBy: [{ sira: "asc" }, { olusturma: "asc" }], select: { id: true, baslik: true, icerik: true } });
  return <DosyaNotlari dosyaId={dosyaId} notlar={notlar} />;
}

async function OzetSekmesi({
  ozet,
  kapsam,
  dosyalar,
  hesapNesneleri,
  silmeYetkisiVar,
  havuzBakiyesi,
  hrefYaz,
}: {
  hrefYaz: (p: { sayfa?: string; alt?: string }) => string;
  ozet: Awaited<ReturnType<typeof kapsamOzeti>>;
  kapsam: Kapsam;
  dosyalar: DosyaSecenegi[];
  hesapNesneleri: Awaited<ReturnType<typeof hesaplariGetir>>;
  silmeYetkisiVar: boolean;
  havuzBakiyesi?: number;
}) {
  const kirilim = !kapsam.dosyaId
    ? await Promise.all(
        dosyalar.map(async (d) => ({ ...d, ozet: await kapsamOzeti({ musteriId: kapsam.musteriId, dosyaId: d.id }) })),
      )
    : [];
  // Muvekkil Ozeti (100) yalniz 1xx hesaplari gosterir; 200 (karsi taraf) ve 300 (adliye) kendi ozetlerindedir.
  const ozetHesaplari = ozet.hesaplar.filter((h) => h.no < 200);
  const digerHesaplar = ozetHesaplari.filter((h) => !h.paraHesabiMi && !h.tutulanHesapMi);
  // Durum: hesaplardaki kalan borclar (muvekkilin bize borcu) ile para trafigindeki bekleyen para (bizde duran muvekkil parasi) karsilastirilir.
  const netBakiye = Math.round((digerHesaplar.reduce((t, h) => t + isaretliBakiye(h), 0) + ozet.paraBakiyesi) * 100) / 100 + 0;
  const kutuHesaplari = [...digerHesaplar.filter((h) => Math.abs(h.bakiye) > 0.001 || /akdi vekalet|harcama|avans/i.test(h.ad))];

  return (
    <div>
      <GenelHesapOzeti ozet={ozet} hrefYaz={hrefYaz} />
      <details
        className={`mb-4 rounded-2xl border px-4 py-3 ${
          netBakiye < -0.001 ? "border-[#ff7a70]/40 bg-[#ff7a70]/[0.07]" : netBakiye > 0.001 ? "border-[#32d74b]/40 bg-[#32d74b]/[0.07]" : "border-white/10 bg-white/[0.03]"
        }`}
      >
        <summary className="cursor-pointer text-[11px] font-semibold uppercase tracking-wider text-white/50">Net bakiye (gizle / göster)</summary>
        <p className={`mt-1 text-lg font-semibold md:text-xl ${bakiyeRengi(netBakiye)}`}>
          {bakiyeYaz(netBakiye)} <span className="text-base font-medium text-white/80">· {bakiyeAcikla(netBakiye)}</span>
        </p>
        <div className="mt-2 grid gap-y-1 text-xs text-white/70 md:text-sm">
          {kutuHesaplari.map((h) => (
            <p key={h.hesapId} className="flex justify-between gap-3">
              <span>{h.no} - {h.ad}</span>
              <span className={`tabular-nums ${bakiyeRengi(isaretliBakiye(h))}`}>{bakiyeYaz(isaretliBakiye(h))}</span>
            </p>
          ))}
          <p className="flex justify-between gap-3">
            <span>Para Trafiği</span>
            <span className={`tabular-nums ${bakiyeRengi(ozet.paraBakiyesi)}`}>{bakiyeYaz(ozet.paraBakiyesi)}</span>
          </p>
        </div>
      </details>

      {!kapsam.dosyaId && (
        <>
      {kirilim.length > 0 && (
        <div className="mb-6">
          <h3 className="mb-1 text-sm font-semibold text-white">Dosyaların kendi ekonomileri</h3>
          <p className="mb-2 text-xs text-white/45">Her kart bir dosyanın özetidir. Karta tıklayınca o dosyanın ekonomisi açılır.</p>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {kirilim.map((d) => {
              const hs = d.ozet.hesaplar.filter((h) => h.no < 200 && !h.paraHesabiMi && !h.tutulanHesapMi);
              const borc = hs.reduce((t, h) => t + h.borc, 0);
              const odenen = hs.reduce((t, h) => t + h.alacak, 0);
              const kalan = hs.reduce((t, h) => t + h.bakiye, 0);
              const satirlar = hs.filter((h) => Math.abs(h.bakiye) > 0.001);
              return (
                <Link
                  key={d.id}
                  href={hrefYaz({ sayfa: d.id })}
                  className="flex flex-col rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition-colors hover:border-[var(--accent)] hover:bg-white/[0.06]"
                >
                  <p className="font-semibold text-white">{d.etiket}</p>
                  {d.ayrinti && <p className="mt-0.5 line-clamp-2 text-[11px] text-white/45">{d.ayrinti}</p>}
                  <div className="mt-3 space-y-1 border-t border-white/10 pt-3 text-xs">
                    <p className="flex justify-between gap-3 text-white/60">
                      <span>Borçlandırılan</span>
                      <span className="tabular-nums text-white/85">{para.format(borc)}</span>
                    </p>
                    <p className="flex justify-between gap-3 text-white/60">
                      <span>Ödenen</span>
                      <span className="tabular-nums text-[#32d74b]">{para.format(odenen)}</span>
                    </p>
                    <p className="flex justify-between gap-3 font-semibold text-white">
                      <span>Bakiye · {bakiyeAcikla(-kalan).toLocaleLowerCase("tr-TR")}</span>
                      <span className={`tabular-nums ${bakiyeRengi(-kalan)}`}>{bakiyeYaz(-kalan + 0)}</span>
                    </p>
                    {d.ozet.paraBakiyesi !== 0 && (
                      <p className="flex justify-between gap-3 text-white/60">
                        <span>Dosyada bekleyen para</span>
                        <span className="tabular-nums text-[#6db8ff]">{para.format(d.ozet.paraBakiyesi)}</span>
                      </p>
                    )}
                    {d.ozet.tutulanToplam !== 0 && (
                      <p className="flex justify-between gap-3 text-white/60">
                        <span>Adliyede tutulan</span>
                        <span className="tabular-nums text-[#ffb340]">{para.format(d.ozet.tutulanToplam)}</span>
                      </p>
                    )}
                    {d.ozet.iadeBekleyen !== 0 && (
                      <p className="flex justify-between gap-3 text-white/60">
                        <span>Müvekkile iade edilecek</span>
                        <span className="tabular-nums text-[#32d74b]">{para.format(d.ozet.iadeBekleyen)}</span>
                      </p>
                    )}
                  </div>
                  {satirlar.length > 0 && (
                    <div className="mt-2 space-y-0.5 border-t border-white/10 pt-2 text-[11px] text-white/50">
                      {satirlar.map((h) => (
                        <p key={h.hesapId} className="flex justify-between gap-3">
                          <span>{h.no} - {h.ad}</span>
                          <span className="tabular-nums">{bakiyeYaz(isaretliBakiye(h))}</span>
                        </p>
                      ))}
                    </div>
                  )}
                  <span className="mt-3 text-xs font-medium text-[#6db8ff]">Bu dosyanın ekonomisine git →</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {!kapsam.dosyaId && (
        <h3 className="mb-1 text-sm font-semibold text-white">Cari hesap türlerine göre toplam (tüm dosyalar)</h3>
      )}
      <div className="glass overflow-x-auto rounded-2xl">
        <table className="w-full text-left text-xs md:text-sm">
          <thead className="text-white/50">
            <tr>
              <th className="px-2 py-2 md:px-4 md:py-3 font-medium">Hesap</th>
              <th className="px-2 py-2 md:px-4 md:py-3 whitespace-nowrap text-right font-medium text-[#ff7a70]/85">Borç</th>
              <th className="px-2 py-2 md:px-4 md:py-3 whitespace-nowrap text-right font-medium text-[#32d74b]/85">Alacak</th>
              <th className="px-2 py-2 md:px-4 md:py-3 whitespace-nowrap text-right font-medium">Bakiye</th>
            </tr>
          </thead>
          <tbody>
            {ozet.hesaplar.map((h, i) => {
              const hesapNesnesi = hesapNesneleri.find((x) => x.id === h.hesapId);
              const hareketVar = Boolean(h.borc || h.alacak);
              const grupAdi = h.no < 200 ? "MÜVEKKİL-100" : h.no < 300 ? "KARŞI TARAF-200" : "ADLİYE-300";
              const oncekiGrup = i === 0 ? "" : ozet.hesaplar[i - 1].no < 200 ? "MÜVEKKİL-100" : ozet.hesaplar[i - 1].no < 300 ? "KARŞI TARAF-200" : "ADLİYE-300";
              return (
                <Fragment key={h.hesapId}>
                {grupAdi !== oncekiGrup && (
                  <tr className="border-t border-white/10 bg-white/[0.03]">
                    <td colSpan={4} className="px-2 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--link)] opacity-80 md:px-4">
                      {grupAdi}
                    </td>
                  </tr>
                )}
                <AcilirHesapSatiri
                  baslik={`${h.no} - ${h.ad}`}
                  href={hrefYaz({ alt: String(h.no) })}
                  acilabilir={Boolean(hesapNesnesi) && (hareketVar || (h.no < 200 && hesapNesnesi!.paraHesabiMi))}
                  hucreler={
                    <>
                      <td className="px-2 py-2 md:px-4 md:py-3 whitespace-nowrap text-right text-white/85">{h.borc ? para.format(h.borc) : "—"}</td>
                      <td className="px-2 py-2 md:px-4 md:py-3 whitespace-nowrap text-right text-white/85">{h.alacak ? para.format(h.alacak) : "—"}</td>
                      <td className="px-2 py-2 md:px-4 md:py-3 whitespace-nowrap text-right font-medium">
                        {h.paraHesabiMi || h.tutulanHesapMi ? <span className="text-[#6db8ff]">{para.format(h.bakiye)}</span> : <Bakiye b={h.bakiye} />}
                      </td>
                    </>
                  }
                >
                  {hesapNesnesi && (
                    <HesapSekmesi
                      kapsam={kapsam}
                      hesap={hesapNesnesi}
                      aktifHesaplar={hesapNesneleri}
                      dosyalar={dosyalar}
                      paraBakiyesi={ozet.paraBakiyesi}
                      havuzBakiyesi={havuzBakiyesi}
                      ozetHesaplar={ozet.hesaplar}
                      silmeYetkisiVar={silmeYetkisiVar}
                      cariSayfaHref={hrefYaz({ alt: String(h.no) })}
                    />
                  )}
                </AcilirHesapSatiri>
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-white/40">
        Her satır o hesabın neticesidir (Borç / Alacak / Bakiye). Para Trafiği ve Adliye hesaplarında bakiye = Alacak − Borç (duran para); diğerlerinde Borç − Alacak.
      </p>

      {kirilim.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-2 text-sm font-semibold text-white">Dosya Kırılımı (kalan borç / bakiye)</h3>
          <div className="glass overflow-x-auto rounded-2xl">
            <table className="w-full text-left text-sm">
              <thead className="text-white/50">
                <tr>
                  <th className="px-4 py-3 font-medium">Dosya</th>
                  {digerHesaplar.map((h) => (
                    <th key={h.hesapId} className="px-4 py-3 text-right font-medium">
                      {h.no} - {h.ad}
                    </th>
                  ))}
                  <th className="px-4 py-3 text-right font-medium">Para Trafiği</th>
                  <th className="px-4 py-3 text-right font-medium">Adliyede Tutulan</th>
                  <th className="px-4 py-3 text-right font-medium">Net</th>
                </tr>
              </thead>
              <tbody>
                {kirilim.map((d) => (
                  <tr key={d.id} className="border-t border-white/[0.06]">
                    <td className="whitespace-nowrap px-4 py-3">
                      <Link href={hrefYaz({ sayfa: d.id })} className="text-white/85 hover:text-[#6db8ff] hover:underline">
                        {d.etiket}
                      </Link>
                    </td>
                    {digerHesaplar.map((h) => (
                      <td key={h.hesapId} className="px-4 py-3 text-right">
                        <Bakiye b={d.ozet.hesaplar.find((x) => x.hesapId === h.hesapId)?.bakiye ?? 0} />
                      </td>
                    ))}
                    <td className="px-4 py-3 text-right text-[#6db8ff]">{para.format(d.ozet.paraBakiyesi)}</td>
                    <td className="px-4 py-3 text-right text-[#ffb340]">{d.ozet.tutulanToplam ? para.format(d.ozet.tutulanToplam) : "—"}</td>
                    <td className="px-4 py-3 text-right font-medium">
                      <Bakiye b={d.ozet.net} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-white/35">
            Dosyaların para trafiği sütunu, müvekkil havuzundan o dosyaya aktarılıp henüz hesaplara dağıtılmamış parayı
            gösterir. Dosyasız (havuzdaki) para yalnızca müvekkil toplamında görünür.
          </p>
        </div>
      )}

      {dosyalar.length > 1 && (
        <div className="mt-8">
          <h3 className="mb-1 text-sm font-semibold text-white">⇄ Dosyalar Arası Virman</h3>
          <p className="mb-2 text-xs text-white/45">
            Bir dosyadaki fazla ödemeyi (ya da adliyede duran tutarı) aynı müvekkilin başka bir dosyasındaki hesaba aktarır.
            Kaynakta borç, hedefte alacak olarak iki satır yazılır; kaynakta aktarılabilir tutarı aşamazsınız.
          </p>
          <DosyalarArasiVirmanFormu
            action={dosyalarArasiVirman.bind(null, kapsam.musteriId)}
            dosyalar={dosyalar}
            sabitKaynakDosyaId={kapsam.dosyaId}
            hesaplar={ozet.hesaplar.map((h) => ({ id: h.hesapId, etiket: `${h.no} - ${h.ad}` }))}
          />
        </div>
      )}
        </>
      )}
    </div>
  );
}

async function HesapSekmesi({
  kapsam,
  hesap,
  aktifHesaplar,
  dosyalar,
  paraBakiyesi: paraBakiyesiGenel,
  havuzBakiyesi,
  ozetHesaplar,
  silmeYetkisiVar,
  cariSayfaHref,
}: {
  // Doluysa: Ozet icinde acilan sade gorunum (yalniz defter + "cari sayfaya git" baglantisi)
  cariSayfaHref?: string;
  kapsam: Kapsam;
  hesap: Awaited<ReturnType<typeof hesaplariGetir>>[number];
  aktifHesaplar: Awaited<ReturnType<typeof hesaplariGetir>>;
  dosyalar: DosyaSecenegi[];
  paraBakiyesi: number;
  havuzBakiyesi?: number;
  ozetHesaplar: Awaited<ReturnType<typeof kapsamOzeti>>["hesaplar"];
  silmeYetkisiVar: boolean;
}) {
  // 201 (karsi taraf) Para Trafigi: musteri Para Trafigi ile ayni islemler, kendi bakiyesi ve kendi havuzu uzerinden.
  // 200'lu (karsi taraf) grubundaki TUM hesaplar (201 Para Trafigi ve vekalet/yargilama gideri gibi diger hesaplar) karsi taraf
  // para trafigi uzerinden calisir; musteri (100'lu) hesaplariyla birebir ayni mantik.
  const karsiPara = hesap.grup === "BORCLU";
  const karsiParaHesapId = karsiPara ? (hesap.paraHesabiMi ? hesap.id : ozetHesaplar.find((o) => o.paraHesabiMi && o.grup === "BORCLU")?.hesapId) : undefined;
  const paraBakiyesi = karsiPara ? (ozetHesaplar.find((o) => o.hesapId === karsiParaHesapId)?.bakiye ?? 0) : paraBakiyesiGenel;
  // Virman kaynaklari: para trafigi (havuz / dosya) ve baska hesaplardaki fazla odemeler.
  const digerKaynaklar = aktifHesaplar
    .filter((h) => !h.paraHesabiMi && h.id !== hesap.id)
    .map((h) => {
      const bakiye = ozetHesaplar.find((o) => o.hesapId === h.id)?.bakiye ?? 0;
      const tutar = Math.max(0, h.tutulanHesapMi ? bakiye : -bakiye);
      const tur = h.iadeHesabiMi ? "iade edilecek tutar" : h.tutulanHesapMi ? "orada duran tutar" : "fazla ödeme";
      return {
        tutar,
        deger: `hesap:${h.id}`,
        etiket: kapsam.dosyaId ? `${h.no} - ${h.ad} — ${tur} ${para.format(tutar)}` : `${h.no} - ${h.ad} — seçilen dosyadaki ${tur}`,
      };
    })
    // Dosya ekraninda aktarilacak tutari olmayan (0 TL) hesaplar listeyi kalabaliklastirmasin
    .filter((k) => !kapsam.dosyaId || k.tutar > 0)
    .map(({ deger, etiket }) => ({ deger, etiket }));
  const kaynaklar = kapsam.dosyaId
    ? [
        ...(karsiPara ? [] : [{ deger: "havuz", etiket: `Tüm dosyalar (${para.format(havuzBakiyesi ?? 0)})` }]),
        { deger: "dosya", etiket: `Bu dosya (${para.format(paraBakiyesi)})` },
        ...digerKaynaklar,
      ]
    : digerKaynaklar.length > 0
      ? [{ deger: "havuz", etiket: `Para Trafiği — ${karsiPara ? "karşı taraf havuzu" : "müvekkil havuzu"} (${para.format(paraBakiyesi)})` }, ...digerKaynaklar]
      : undefined;
  const satirlar = await hesapDefteri(kapsam, { ...hesap, no: hesap.no, ad: hesap.ad });
  // Para Trafigi: odeme yontemleri (Nakit / Banka / ...), yoneticiye yerinde duzenleme penceresi
  // Vekalet vb. hesaplarin "Para Girisi" formu da odeme sekillerini kullanir.
  const yontemler = (await secenekleriGetir("odeme_yontemi")).map((y) => ({ id: y.id, etiket: y.etiket }));
  const yontemListesi = silmeYetkisiVar ? await secenekListesiTumDegerlerle("odeme_yontemi") : null;
  const borcludanToplam = hesap.paraHesabiMi
    ? satirlar.filter((x) => x.borcludan && x.alacak > 0).reduce((t, x) => t + x.alacak, 0)
    : 0;
  const yontemToplamlari = new Map<string, number>();
  if (hesap.paraHesabiMi) {
    for (const x of satirlar) {
      if (x.alacak > 0 && !x.turetilmis && x.odemeYontemi) {
        yontemToplamlari.set(x.odemeYontemi, (yontemToplamlari.get(x.odemeYontemi) ?? 0) + x.alacak);
      }
    }
  }
  const musteriDuzeyi = !kapsam.dosyaId;
  const kapsamDosyaId = kapsam.dosyaId ?? "";
  const hedefler = aktifHesaplar
    .filter((h) => !h.paraHesabiMi)
    .map((h) => {
      const o = ozetHesaplar.find((x) => x.hesapId === h.id);
      // Dağıtım penceresinde önerilecek tutar: o hesabın açık (kapanmamış) borcu.
      const acik = h.tutulanHesapMi ? 0 : Math.max(0, Math.round(((o?.borc ?? 0) - (o?.alacak ?? 0)) * 100) / 100);
      return { id: h.id, etiket: `${h.no} - ${h.ad}`, acik };
    });
  // Virman formunda "Tahsilat seç": para hesabına girmiş gerçek ödemeler (virman/türetilmiş satırlar hariç).
  const paraHesabiNesnesi = hesap.paraHesabiMi ? hesap : aktifHesaplar.find((h) => h.paraHesabiMi && h.grup === hesap.grup);
  const paraDefteri = hesap.paraHesabiMi ? satirlar : paraHesabiNesnesi ? await hesapDefteri(kapsam, { ...paraHesabiNesnesi, no: paraHesabiNesnesi.no, ad: paraHesabiNesnesi.ad }) : [];
  const tahsilatlar = paraDefteri
    .filter((x) => x.alacak > 0 && !x.turetilmis && x.duzenle?.tip === "hareket" && (x.mahsupKalan === undefined || x.mahsupKalan > 0.001))
    .sort((a, b) => b.tarih.getTime() - a.tarih.getTime())
    .map((x) => {
      const ac = x.aciklama.length > 48 ? `${x.aciklama.slice(0, 47)}…` : x.aciklama;
      return {
        id: x.id,
        tutar: x.mahsupKalan ?? x.alacak,
        aciklama: x.aciklama,
        etiket: `${x.tarih.toLocaleDateString("tr-TR")} · ${para.format(x.mahsupKalan ?? x.alacak)}${x.mahsupKalan !== undefined && x.mahsupKalan < x.alacak ? ` (kalan; ${para.format(x.alacak)} gelmişti)` : ""}${x.odemeYontemi ? ` · ${x.odemeYontemi}` : ""}${x.dosyaEtiketi && !kapsam.dosyaId ? ` · ${x.dosyaEtiketi}` : ""}${ac ? ` · ${ac}` : ""}`,
      };
    });

  const turListesi = hesap.masrafHesabiMi && silmeYetkisiVar ? await secenekListesiTumDegerlerle("masraf_turu") : null;
  const karsiTaraflar = hesap.masrafHesabiMi
    ? await prisma.karsiTaraf.findMany({
        where: kapsam.dosyaId
          ? { dosyalar: { some: { dosyaId: kapsam.dosyaId } } }
          : { musteriId: kapsam.musteriId },
        select: { id: true, ad: true },
        orderBy: { ad: "asc" },
      })
    : [];
  const tumMasraflar = hesap.masrafHesabiMi
    ? (
        await prisma.dosyaMasrafi.findMany({
          where: kapsam.dosyaId
            ? { dosyaId: kapsam.dosyaId }
            : { dosya: { muvekkiller: { some: { musteriId: kapsam.musteriId } } } },
          include: { cariKod: true, tur: true },
          orderBy: { tarih: "desc" },
        })
      ).map((m) => ({ ...m, tutar: Number(m.tutar), cariKod: { ...m.cariKod, maktuTutar: null }, tur: { ...m.tur, maktuTutar: null } }))
    : [];

  // Borçlandırıcı cari (Akdi Vekalet, Harcama…): sayfa şablonu = özet (Borçlandırılan / Karşılanan / Kalan) + iki düğme.
  const cariOzeti = ozetHesaplar.find((o) => o.hesapId === hesap.id);
  const sablonMu = !cariSayfaHref && !hesap.paraHesabiMi && !hesap.tutulanHesapMi;
  const borclandirilan = cariOzeti?.borc ?? 0;
  const karsilanan = cariOzeti?.alacak ?? 0;
  const kalanBorc = Math.round((borclandirilan - karsilanan) * 100) / 100;
  const bekleyenPara = Math.round(Math.max(0, paraBakiyesi) * 100) / 100;
  // Para trafiği özeti: gelen para ne kadar, hangi hesaba ne kadar mahsup / virman edildi, ne kadar işlem bekliyor.
  const paraOzeti = (() => {
    if (!hesap.paraHesabiMi) return null;
    const gelenToplam = satirlar.filter((x) => !x.turetilmis).reduce((t, x) => t + x.alacak, 0);
    const gruplar = new Map<string, { etiket: string; tur: "MAHSUP" | "VİRMAN" | "DİĞER"; tutar: number }>();
    for (const x of satirlar) {
      if (x.borc <= 0.001) continue;
      const [ilkHam, ikinci] = x.aciklama.split("\n");
      const ilk = ilkHam.replace(/^ANINDA /, "");
      let tur: "MAHSUP" | "VİRMAN" | "DİĞER" = "DİĞER";
      let etiket = ilk;
      if (ilk.startsWith("MAHSUP: ")) {
        tur = "MAHSUP";
        etiket = ilk.slice(8);
      } else if (ilk.startsWith("VİRMAN / GİDEN")) {
        tur = "VİRMAN";
        etiket = (ikinci ?? "").replace(/^→\s*/, "").replace(/^\d+\s*-\s*/, "");
      }
      const anahtar = `${tur}|${etiket}`;
      const g = gruplar.get(anahtar) ?? { etiket, tur, tutar: 0 };
      g.tutar += x.borc;
      gruplar.set(anahtar, g);
    }
    const dagitilan = [...gruplar.values()].reduce((t, g) => t + g.tutar, 0);
    return { gelenToplam, gruplar: [...gruplar.values()].sort((a, b) => b.tutar - a.tutar), kalan: Math.round((gelenToplam - dagitilan) * 100) / 100 };
  })();
  return (
    <div>
      {paraOzeti && paraOzeti.gelenToplam > 0 && (
        <div className="mb-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 text-sm">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">Para trafiği özeti</p>
          <p className="mt-2 flex justify-between gap-3 border-b border-white/10 pb-1.5 font-medium text-white">
            <span>Gelen paralar</span>
            <span className="tabular-nums text-[#32d74b]">{para.format(paraOzeti.gelenToplam)}</span>
          </p>
          {paraOzeti.gruplar.map((g) => (
            <p key={`${g.tur}|${g.etiket}`} className="flex justify-between gap-3 py-0.5 text-white/85">
              <span>
                <span className="mr-1.5 rounded bg-violet-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-violet-200">{g.tur}</span>
                {g.etiket}
              </span>
              <span className="tabular-nums text-[#ff7a70]">−{para.format(g.tutar)}</span>
            </p>
          ))}
          <p className="mt-1 flex justify-between gap-3 border-t border-white/20 pt-1.5 font-semibold text-white">
            <span>Kalan (işlem bekleyen para)</span>
            <span className={`tabular-nums ${paraOzeti.kalan > 0.001 ? "text-[#ffd08a]" : "text-white/60"}`}>{para.format(paraOzeti.kalan)}</span>
          </p>
        </div>
      )}
      {sablonMu && (
        <div className="mb-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-white/45">Borçlandırılan</p>
              <p className="text-base font-semibold tabular-nums text-[#ff7a70]">{para.format(borclandirilan)}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-white/45">Karşılanan</p>
              <p className="text-base font-semibold tabular-nums text-[#32d74b]">{para.format(karsilanan)}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wider text-white/45">Kalan borç</p>
              <p className={`text-base font-semibold tabular-nums ${kalanBorc > 0.001 ? "text-[#ff7a70]" : kalanBorc < -0.001 ? "text-[#32d74b]" : "text-white/60"}`}>{para.format(kalanBorc)}</p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href="#borclandir" className="rounded-lg border border-white/20 px-3 py-1.5 text-sm text-white hover:bg-white/[0.08]">
              ＋ Borçlandır
            </a>
            <a href="#mahsup-yap" className="rounded-lg border border-white/20 px-3 py-1.5 text-sm text-white hover:bg-white/[0.08]">
              ⇄ Para Trafiğinden Mahsup
            </a>
          </div>
          {bekleyenPara > 0.001 && kalanBorc > 0.001 && (
            <p className="mt-2 text-xs text-[#ffd08a]">
              Para trafiğinde {para.format(bekleyenPara)} bekliyor; bu cariye mahsup edilsin mi?{" "}
              <a href="#mahsup-yap" className="font-semibold underline">
                Mahsup yap →
              </a>
            </p>
          )}
        </div>
      )}
      {borcludanToplam > 0 && (
        <div className="mb-3">
          <span className="rounded-full border border-[#ffb340]/30 bg-[#ffb340]/[0.07] px-3 py-1 text-xs text-white/80">
            Karşı taraftan gelen: <b className="text-[#ffb340]">{para.format(borcludanToplam)}</b>
          </span>
        </div>
      )}
      {yontemToplamlari.size > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {[...yontemToplamlari.entries()].map(([yontem, tutar]) => (
            <span key={yontem} className="rounded-full border border-[#6db8ff]/30 bg-[#6db8ff]/[0.07] px-3 py-1 text-xs text-white/80">
              Alınan ({yontem}): <b className="text-[#6db8ff]">{para.format(tutar)}</b>
            </span>
          ))}
        </div>
      )}
      <Defter
        satirlar={satirlar}
        paraHesabiMi={hesap.paraHesabiMi}
        tutulanHesapMi={hesap.tutulanHesapMi}
        dosyaSutunu={musteriDuzeyi}
        silmeYetkisiVar={silmeYetkisiVar}
        yontemler={yontemler}
        kompakt={Boolean(cariSayfaHref)}
        baslik={`${hesap.no} - ${hesap.ad} · Hareketler`}
        virman={{ eylem: (karsiPara ? karsiVirmanYap : virmanYap).bind(null, kapsam.musteriId, kapsamDosyaId), eylemSonuclu: virmanYapSonuclu.bind(null, karsiPara, kapsam.musteriId, kapsamDosyaId), dagit: dagitimYap.bind(null, karsiPara, kapsam.musteriId, kapsamDosyaId), hedefler, kapsamDosyaId }}
        bosMesaj={`${hesap.no} - ${hesap.ad} hesabında henüz hareket yok.`}
      />

      {cariSayfaHref ? (
        <div className="mt-2 flex justify-end">
          <Link href={cariSayfaHref} className="text-xs text-[#6db8ff] hover:underline">
            {hesap.no} - {hesap.ad} sayfasına git (kayıt girişi) →
          </Link>
        </div>
      ) : (
      <>
      {hesap.paraHesabiMi ? (
        <>
          <h3 className="mb-2 mt-6 text-sm font-semibold text-white">
            + Alacak Kaydı (Ödeme Geldi){musteriDuzeyi ? " (dosya seçerseniz o dosyaya da işlenir)" : " (müvekkil ekonomisinde de görünür)"}
          </h3>
          <OdemeFormu
            action={(karsiPara ? karsiOdemeEkle : odemeEkle).bind(null, kapsam.musteriId)}
            paraKaynagiGizli={karsiPara}
            dosyalar={dosyalar}
            sabitDosyaId={kapsam.dosyaId}
            yontemler={yontemler}
            yontemListesi={yontemListesi ?? undefined}
            hedefler={hedefler}
          />
          <PanelBasligi
            baslik="⇄ Mahsup"
            ipucu="Para trafiğindeki (henüz dağıtılmamış) parayı bir hesaba aktarır, ya da bir hesaptaki fazla ödemeyi başka hesaba taşır. Örn. müvekkilden gelen 5.000 TL'yi 102 - Harcama hesabına aktararak masrafı karşılarsınız. Para Nereden: 'Tüm dosyalar' müvekkilin bütün dosyalarındaki bekleyen parayı, 'Bu dosya' yalnızca bu dosyaya girilen parayı gösterir."
          />
          <VirmanFormu
            action={(karsiPara ? karsiVirmanYap : virmanYap).bind(null, kapsam.musteriId, kapsamDosyaId)}
            hedefler={hedefler}
            dosyalar={dosyalar}
            sabitDosyaId={kapsam.dosyaId}
            mevcutBakiye={paraBakiyesi}
            kaynaklar={kaynaklar}
            tahsilatlar={tahsilatlar}
          />
          <PanelBasligi
            baslik="⇉ Toplu Tasnif"
            ipucu={'Bir parayı birden fazla dosya / hesaba böler. Örn. karşı taraftan gelen 50.000 TL: 36.000 masraf iadesi (Harcama), 14.000 vekalet ücreti kesintisi (Akdi Vekalet); ya da kalanı müvekkile ödeme. Her satıra "neye mahsup edildiğini" yazın.'}
          />
          <TopluTasnifFormu
            action={(karsiPara ? karsiTopluTasnif : topluTasnif).bind(null, kapsam.musteriId, kapsamDosyaId)}
            hedefler={hedefler}
            dosyalar={dosyalar}
            sabitDosyaId={kapsam.dosyaId}
            mevcutBakiye={paraBakiyesi}
            kaynaklar={
              kapsam.dosyaId
                ? [
                    ...(karsiPara ? [] : [{ deger: "havuz", etiket: "Tüm dosyalar", bakiye: havuzBakiyesi ?? 0 }]),
                    { deger: "dosya", etiket: "Bu dosyanın para trafiği", bakiye: paraBakiyesi },
                  ]
                : undefined
            }
          />
        </>
      ) : (
        <>
          <h3 className="mb-1 mt-6 text-sm font-semibold text-white">↪ Virman</h3>
          <p className="mb-2 text-[10px] leading-snug text-white/30">
            Bu hesaptaki bakiyeyi başka hesaba aktarır (hesaplar arası virman).
            Bu hesapta duran tutarı (fazla ödeme / adliyede duran para) istediğiniz başka bir hesaba aktarın; bu hesaptan Borç olarak düşer, hedef hesaba Alacak yazılır.
            Örn. 108 - Avans bakiyesini 102 - Harcama hesabına, 103 - Bloke Para&apos;yı adliye hesabına, adliyeden dönen parayı geri aktarabilirsiniz.
          </p>
          <VirmanFormu
            action={virmanYap.bind(null, kapsam.musteriId, kapsamDosyaId)}
            hedefler={hedefler.filter((h) => h.id !== hesap.id)}
            disaridanDoldur
            dosyalar={dosyalar}
            sabitDosyaId={kapsam.dosyaId}
            mevcutBakiye={paraBakiyesi}
            kaynaklar={[
              {
                deger: `hesap:${hesap.id}`,
                bakiye: kapsam.dosyaId
                  ? Math.max(0, hesap.tutulanHesapMi ? (ozetHesaplar.find((o) => o.hesapId === hesap.id)?.bakiye ?? 0) : -(ozetHesaplar.find((o) => o.hesapId === hesap.id)?.bakiye ?? 0))
                  : undefined,
                etiket: kapsam.dosyaId
                  ? `${hesap.no} - ${hesap.ad} — aktarılabilir ${para.format(Math.max(0, hesap.tutulanHesapMi ? (ozetHesaplar.find((o) => o.hesapId === hesap.id)?.bakiye ?? 0) : -(ozetHesaplar.find((o) => o.hesapId === hesap.id)?.bakiye ?? 0)))}`
                  : `${hesap.no} - ${hesap.ad} — seçilen dosyadaki tutar`,
              },
            ]}
          />
          {hesap.iadeHesabiMi && (
            <>
              <h3 className="mb-1 mt-6 text-sm font-semibold text-white">↩ Müvekkile İade Edildi</h3>
              <p className="mb-2 text-xs text-white/45">
                Parayı müvekkile gerçekten gönderdiğinizde buraya yazın; bu hesaptaki tutar düşer ve iade görevi kapanır. Dekont henüz yoksa boş bırakıp daha sonra kaydı
                düzenleyebilirsiniz. Yanlış girdiyseniz satırdaki Düzenle / Sil ile düzeltilir.
              </p>
              <BorcFormu
                action={borcEkle.bind(null, kapsam.musteriId)}
                hesapId={hesap.id}
                dosyalar={dosyalar}
                sabitDosyaId={kapsam.dosyaId}
                tutarEtiketi="İade Edilen Tutar"
                aciklamaEtiketi="Nasıl / Dekont"
                aciklamaIpucu="ör. IBAN'a havale, dekont no"
                butonMetni="İade Edildi"
              />
            </>
          )}
          {!hesap.tutulanHesapMi && !hesap.masrafHesabiMi && (
            <>
              <h3 className="mb-1 mt-6 text-sm font-semibold text-white">+ Para Girişi (Alacak)</h3>
              <p className="mb-2 text-xs text-white/45">
                Kayıt arka planda Para Trafiği üzerinden yapılır: para önce Para Trafiği’ne girer (Kasa ve ödeme şekli dahil), ardından bu hesaba mahsup edilir.
              </p>
              <OdemeFormu
                action={(karsiPara ? karsiOdemeEkle : odemeEkle).bind(null, kapsam.musteriId)}
                paraKaynagiGizli={karsiPara}
                dosyalar={dosyalar}
                sabitDosyaId={kapsam.dosyaId}
                yontemler={yontemler}
                yontemListesi={yontemListesi ?? undefined}
                sabitVirmanHedefi={{ id: hesap.id, etiket: `${hesap.no} - ${hesap.ad}` }}
              />
            </>
          )}
          {!hesap.tutulanHesapMi && (
            <h3 id="borclandir" className="mb-2 mt-6 scroll-mt-20 text-sm font-semibold text-white">{hesap.masrafHesabiMi ? "+ Masraf Ekle" : "+ Borçlandırma"}</h3>
          )}
          {hesap.tutulanHesapMi ? null : hesap.masrafHesabiMi ? (
            <>
              <MasrafFormu
                action={masrafEkle.bind(null, kapsam.musteriId)}
                varsayilanCariKod={hesap.eskiKod ?? undefined}
                dosyaSecimi={{ sabitDosyaId: kapsam.dosyaId, dosyalar }}
                karsiTaraflar={karsiTaraflar}
                turDuzenleyici={
                  turListesi ? (
                    <SecenekDuzenleyiciPenceresi listeId={turListesi.id} baslik="Masraf Türü" degerler={turListesi.degerler} />
                  ) : undefined
                }
              />
              {kapsam.dosyaId && (
                <div className="mt-3">
                  <Link href={`/kokpit/dava-dosyalari/${kapsam.dosyaId}/masraf-aktar`}>
                    <Dugme varyant="ikincil">Excel&apos;den masraf aktar</Dugme>
                  </Link>
                </div>
              )}
            </>
          ) : (
            <BorcFormu
              action={borcEkle.bind(null, kapsam.musteriId)}
              hesapId={hesap.id}
              dosyalar={dosyalar}
              sabitDosyaId={kapsam.dosyaId}
              aciklamaIpucu={/akdi vekalet/i.test(hesap.ad) ? "ör. dosyanın hizmet bedeli" : /avans/i.test(hesap.ad) ? "ör. dosya giderleri için istenen avans" : undefined}
            />
          )}
          <h3 id="mahsup-yap" className="mb-2 mt-6 scroll-mt-20 text-sm font-semibold text-white">⇄ Para Trafiğinden Mahsup (ya da başka hesaptan)</h3>
          <VirmanFormu
            action={(karsiPara ? karsiVirmanYap : virmanYap).bind(null, kapsam.musteriId, kapsamDosyaId)}
            hedefler={hedefler}
            sabitHedefId={hesap.id}
            dosyalar={dosyalar}
            sabitDosyaId={kapsam.dosyaId}
            mevcutBakiye={paraBakiyesi}
            kaynaklar={kaynaklar}
            tahsilatlar={tahsilatlar}
          />
        </>
      )}

      {hesap.masrafHesabiMi && tumMasraflar.length > 0 && (
        <details className="mt-6 rounded-2xl border border-white/10 p-4">
          <summary className="cursor-pointer text-sm text-white/70">
            Tüm masraf kayıtları ve yansıtma ayarı (Müvekkil / Büro / Karşı Taraf)
          </summary>
          <div className="mt-4">
            <MasrafListesi masraflar={tumMasraflar} dosyaId={kapsam.dosyaId ?? tumMasraflar[0]?.dosyaId ?? ""} silmeYetkisiVar={silmeYetkisiVar} />
          </div>
        </details>
      )}
      </>
      )}
    </div>
  );
}

function HesapYonetimi({ hesaplar }: { hesaplar: Awaited<ReturnType<typeof hesaplariGetir>> }) {
  return (
    <div>
      <p className="mb-3 text-sm text-white/55">
        Cari hesap planı: müvekkil ile büro arasındaki hesaplar 100–199, karşı taraf ile olanlar 200–299, adliye ile olanlar 300–399 aralığındadır. Yeni hesap eklerken kod aralığı hesabın grubunu belirler. &quot;Tutulan&quot; hesaplar, üçüncü kişide/adliyede duran parayı gösterir (ör. 301 harcama, 302 teminat); müvekkilin borcu sayılmaz. Kaydı olan hesap silinemez, pasife alınabilir.</p>
      <div className="mb-4 overflow-x-auto rounded-xl border border-white/10 bg-white/[0.02]">
        <div className="divide-y divide-white/[0.06] text-xs">
          {hesaplar.map((h) => (
            <div key={h.id} className={`flex items-center gap-2 px-2 py-0.5 ${h.aktifMi ? "" : "opacity-45"}`}>
              <form action={hesapGuncelle.bind(null, h.id)} className="flex items-center gap-1">
                <input
                  name="no"
                  type="number"
                  min={100}
                  max={399}
                  defaultValue={h.no}
                  required
                  disabled={h.paraHesabiMi}
                  title="Hesap kodu (100 müvekkil, 200 karşı taraf, 300 adliye)"
                  className="h-6 w-14 rounded border border-white/10 bg-transparent px-1 text-xs font-medium text-white disabled:opacity-60"
                />
                <input name="ad" defaultValue={h.ad} required className="h-6 w-52 rounded border border-white/10 bg-transparent px-1.5 text-xs text-white" />
                <button className="h-6 rounded border border-white/15 px-2 text-[11px] text-white/80 hover:bg-white/10">Kaydet</button>
              </form>
              <span className="w-28 shrink-0 text-white/55">
                {h.grup === "ADLIYE" ? "Adliye" : h.grup === "BORCLU" ? "Karşı Taraf" : "Müvekkil"}
                {h.tutulanHesapMi ? " · tutulan" : h.paraHesabiMi ? " · para" : ""}
              </span>
              <span className="w-10 shrink-0 text-white/55">{h.aktifMi ? "Aktif" : "Pasif"}</span>
              {!h.paraHesabiMi && (
                <div className="ml-auto flex items-center gap-1">
                  <form action={hesapAktifligiDegistir.bind(null, h.id, !h.aktifMi)}>
                    <button className="h-6 rounded border border-white/15 px-2 text-[11px] text-white/70 hover:bg-white/10">{h.aktifMi ? "Pasife Al" : "Aktif Et"}</button>
                  </form>
                  <OnayliButon sifreIste boyut="kompakt" eylem={hesapSil.bind(null, h.id)} mesaj={`${h.no} - ${h.ad} hesabı silinsin mi?`}>
                    Sil
                  </OnayliButon>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <form action={hesapEkle} className="glass grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-4">
        <div>
          <label className="mb-1 block text-sm font-medium text-white/70" htmlFor="yeni-kod">
            Yeni Hesap Kodu
          </label>
          <Girdi id="yeni-kod" name="no" type="number" min={1} placeholder="108 / 201 / 303" required />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-white/70" htmlFor="yeni-ad">
            Hesap Adı
          </label>
          <Girdi id="yeni-ad" name="ad" placeholder="ör. Bilirkişi" required />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-white/70" htmlFor="yeni-tur">
            Hesap Türü
          </label>
          <Secim id="yeni-tur" name="tur" defaultValue="">
            <option value="">Otomatik (300 serisi tutulan, diğerleri normal)</option>
            <option value="normal">Normal (müvekkilin borcu)</option>
            <option value="tutulan">Tutulan (üçüncü kişide duran para)</option>
          </Secim>
        </div>
        <div className="flex items-end">
          <GonderButonu>+ Hesap Ekle</GonderButonu>
        </div>
      </form>
    </div>
  );
}

// Karsi Taraf (200) ve Adliye (300) ozetleri: Muvekkil Ozeti (100) ile ayni kalip - ustte durum karti,
// altta Borc / Alacak / Bakiye tablosu; satira tiklaninca o hesabin defteri acilir.
function GrupOzeti({
  karsiTarafMi,
  hesaplar,
  ozetOf,
  hrefYaz,
  defterAnahtari,
  defterEtiketi,
  kapsam,
  aktifHesaplar,
  dosyalar,
  paraBakiyesi,
  havuzBakiyesi,
  ozetHesaplar,
  silmeYetkisiVar,
}: {
  karsiTarafMi: boolean;
  hesaplar: Awaited<ReturnType<typeof hesaplariGetir>>;
  ozetOf: (hesapId: string) => { borc: number; alacak: number; bakiye: number } | undefined;
  hrefYaz: (p: { sayfa?: string; alt?: string }) => string;
  defterAnahtari: string;
  defterEtiketi: string;
  kapsam: Kapsam;
  aktifHesaplar: Awaited<ReturnType<typeof hesaplariGetir>>;
  dosyalar: DosyaSecenegi[];
  paraBakiyesi: number;
  havuzBakiyesi?: number;
  ozetHesaplar: Awaited<ReturnType<typeof kapsamOzeti>>["hesaplar"];
  silmeYetkisiVar: boolean;
}) {
  const satirlar = hesaplar.map((h) => ({ h, o: ozetOf(h.id) ?? { borc: 0, alacak: 0, bakiye: 0 } }));
  // Karsi taraf: bakiye = Borc - Alacak (pozitif: karsi taraf bize borclu). Adliye: bakiye = Alacak - Borc (orada duran para).
  const normalSatirlar = satirlar.filter((s) => !s.h.paraHesabiMi);
  const pozitifler = normalSatirlar.filter((s) => s.o.bakiye > 0.001);
  const negatifler = normalSatirlar.filter((s) => s.o.bakiye < -0.001);
  const toplam = Math.round(normalSatirlar.reduce((t, s) => t + s.o.bakiye, 0) * 100) / 100;
  const durumSinifi =
    toplam > 0.001
      ? "border-[#32d74b]/40 bg-[#32d74b]/[0.07]"
      : toplam < -0.001
        ? "border-[#ffb340]/40 bg-[#ffb340]/[0.07]"
        : "border-white/10 bg-white/[0.03]";
  const ad = karsiTarafMi ? "Karşı taraf" : "Adliye";

  return (
    <div>
      <div className={`mb-4 rounded-2xl border px-4 py-3 ${durumSinifi}`}>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-white/50">{ad} özetine göre durum</p>
        <p className="mt-1 text-lg font-semibold text-white md:text-xl">
          {karsiTarafMi ? (
            toplam > 0.001 ? (
              <>
                Karşı taraftan <span className="text-[#32d74b]">{para.format(toplam)}</span> alacaklıyız
              </>
            ) : toplam < -0.001 ? (
              <>
                Karşı tarafa <span className="text-[#ffb340]">{para.format(-toplam)}</span> borçluyuz
              </>
            ) : (
              "Karşı taraf ile aramızda borç / alacak yok"
            )
          ) : toplam > 0.001 ? (
            <>
              Adliyede <span className="text-[#32d74b]">{para.format(toplam)}</span> tutulan paramız var
            </>
          ) : toplam < -0.001 ? (
            <>
              Adliyeden <span className="text-[#ffb340]">{para.format(-toplam)}</span> fazla tahsil edilmiş
            </>
          ) : (
            "Adliye ile aramızda bekleyen tutar yok"
          )}
        </p>
        <div className="mt-2 grid gap-x-6 gap-y-1 text-xs text-white/70 md:grid-cols-2 md:text-sm">
          <div>
            <p className="mb-0.5 text-white/45">
              {karsiTarafMi ? "Karşı tarafın bize borcu" : "Adliyede tutulan"}: {para.format(pozitifler.reduce((t, s) => t + s.o.bakiye, 0))}
            </p>
            {pozitifler.length === 0 && <p className="text-white/40">— kalan tutar yok</p>}
            {pozitifler.map((s) => (
              <p key={s.h.id} className="flex justify-between gap-3">
                <span>
                  {s.h.no} - {s.h.ad}
                </span>
                <span className="tabular-nums text-[#ff7a70]">{para.format(s.o.bakiye)}</span>
              </p>
            ))}
          </div>
          <div>
            <p className="mb-0.5 text-white/45">
              {karsiTarafMi ? "Karşı taraf lehine (fazla ödeme)" : "Fazla tahsil edilen"}: {para.format(negatifler.reduce((t, s) => t - s.o.bakiye, 0))}
            </p>
            {negatifler.length === 0 && <p className="text-white/40">— yok</p>}
            {negatifler.map((s) => (
              <p key={s.h.id} className="flex justify-between gap-3">
                <span>
                  {s.h.no} - {s.h.ad}
                </span>
                <span className="tabular-nums text-[#32d74b]">{para.format(-s.o.bakiye)}</span>
              </p>
            ))}
          </div>
        </div>
      </div>

      <div className="glass overflow-x-auto rounded-2xl">
        <table className="w-full text-left text-xs md:text-sm">
          <thead className="text-white/50">
            <tr>
              <th className="px-2 py-2 font-medium md:px-4 md:py-3">Hesap</th>
              <th className="whitespace-nowrap px-2 py-2 text-right font-medium text-[#ff7a70]/85 md:px-4 md:py-3">Borç</th>
              <th className="whitespace-nowrap px-2 py-2 text-right font-medium text-[#32d74b]/85 md:px-4 md:py-3">Alacak</th>
              <th className="whitespace-nowrap px-2 py-2 text-right font-medium md:px-4 md:py-3">Bakiye</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-white/[0.06] hover:bg-white/[0.04]">
              <td className="px-2 py-2 md:px-4 md:py-3" colSpan={3}>
                <Link href={hrefYaz({ alt: defterAnahtari })} className="text-white hover:underline">
                  {defterEtiketi}
                </Link>
              </td>
              <td className="px-2 py-2 text-right text-xs text-[var(--link)] md:px-4 md:py-3">
                <Link href={hrefYaz({ alt: defterAnahtari })}>defteri aç →</Link>
              </td>
            </tr>
            {satirlar.map(({ h, o }) => (
              <AcilirHesapSatiri
                key={h.id}
                baslik={`${h.no} - ${h.ad}`}
                acilabilir={Boolean(o.borc || o.alacak)}
                hucreler={
                  <>
                    <td className="whitespace-nowrap px-2 py-2 text-right text-white/85 md:px-4 md:py-3">{o.borc ? para.format(o.borc) : "—"}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-right text-white/85 md:px-4 md:py-3">{o.alacak ? para.format(o.alacak) : "—"}</td>
                    <td className="whitespace-nowrap px-2 py-2 text-right font-medium md:px-4 md:py-3">
                      {h.tutulanHesapMi || h.paraHesabiMi ? <span className="text-[#6db8ff]">{para.format(o.bakiye)}</span> : <Bakiye b={o.bakiye} />}
                    </td>
                  </>
                }
              >
                <HesapSekmesi
                  kapsam={kapsam}
                  hesap={h}
                  aktifHesaplar={aktifHesaplar}
                  dosyalar={dosyalar}
                  paraBakiyesi={paraBakiyesi}
                  havuzBakiyesi={havuzBakiyesi}
                  ozetHesaplar={ozetHesaplar}
                  silmeYetkisiVar={silmeYetkisiVar}
                  cariSayfaHref={hrefYaz({ alt: String(h.no) })}
                />
              </AcilirHesapSatiri>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// 201 / 301 defterleri eski satir bicimini (cari-defter.ts) kullanir; musteri 100 hesaplarindaki yeni Defter ile
// (Akis / Gosterge / Tablo gorunumleri, toplu islem, ayni renk ve duzen) gosterilir.
function yeniDefteraUyarla(satirlar: Awaited<ReturnType<typeof borcluDefteri>>, dosyaId: string): DefterSatiri[] {
  return satirlar.map((s) => ({
    id: s.id,
    tarih: s.tarih,
    dosyaId,
    dosyaEtiketi: null,
    aciklama: s.aciklama,
    borc: s.borc,
    alacak: s.alacak,
    silme: s.silme,
    duzenleHref: s.duzenleHref,
    tahsilDegistir: s.tahsilDegistir,
  }));
}

const bakiyeYorumuAdliye = (b: number) =>
  b > 0
    ? `Adliyede büronun ${para.format(b)} tutarında ödenmiş/bekleyen bakiyesi var.`
    : b < 0
      ? `Büro adliyeden ${para.format(-b)} fazla tahsil etmiş.`
      : "Mutabık — adliye ile bakiye yok.";
const bakiyeYorumuBorclu = (b: number) =>
  b > 0
    ? `Karşı taraftan tahsil edilecek ${para.format(b)} bakiye var.`
    : b < 0
      ? `Karşı taraftan ${para.format(-b)} fazla tahsil edilmiş.`
      : "Mutabık — karşı taraftan beklenen bakiye yok.";

async function AdliyeSekmesi({ dosyaId, silmeYetkisiVar }: { dosyaId: string; silmeYetkisiVar: boolean }) {
  const satirlar = await adliyeDefteri(dosyaId);
  return (
    <div>
      <p className="mb-3 text-sm text-white/55">Büro ile mahkeme/icra dairesi arasındaki ödeme ve iadeler.</p>
      <Defter
        satirlar={yeniDefteraUyarla(satirlar, dosyaId)}
        paraHesabiMi={false}
        dosyaSutunu={false}
        silmeYetkisiVar={silmeYetkisiVar}
        baslik="Adliye · Hareketler"
        bosMesaj="Bu dosyada adliye ile işlenmiş bir hareket yok."
      />
      <p className="mt-2 text-xs text-white/55">
        {bakiyeYorumuAdliye(satirlar.reduce((t, s) => t + s.borc - s.alacak, 0))}
      </p>
      <h3 className="mb-2 mt-6 text-sm font-semibold text-white">Adliye Hareketi Ekle</h3>
      <AdliBirimHareketFormu action={adliBirimHareketiEkle.bind(null, dosyaId)} />
    </div>
  );
}

async function BorcluSekmesi({ dosyaId, silmeYetkisiVar }: { dosyaId: string; silmeYetkisiVar: boolean }) {
  const satirlar = await borcluDefteri(dosyaId);
  return (
    <div>
      <p className="mb-3 text-sm text-white/55">Karşı taraftan beklenen ve tahsil edilen tutarlar.</p>
      <Defter
        satirlar={yeniDefteraUyarla(satirlar, dosyaId)}
        paraHesabiMi={false}
        dosyaSutunu={false}
        silmeYetkisiVar={silmeYetkisiVar}
        baslik="Karşı Taraf Alacağı · Hareketler"
        bosMesaj="Bu dosyada karşı taraftan beklenen bir alacak yok."
      />
      <p className="mt-2 text-xs text-white/55">
        {bakiyeYorumuBorclu(satirlar.reduce((t, s) => t + s.borc - s.alacak, 0))}
      </p>
      <h3 className="mb-2 mt-6 text-sm font-semibold text-white">Karşı Taraf Alacağı Ekle</h3>
      <KarsiTarafAlacagiFormu action={karsiTarafAlacagiEkle.bind(null, dosyaId)} />
    </div>
  );
}

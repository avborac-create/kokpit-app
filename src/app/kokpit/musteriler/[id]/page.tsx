import Link from "next/link";
import { prisma } from "@/core/db/prisma";
import { YabanciKunyesi } from "@/modules/musteri/components/yabanci-kunyesi";
import { YABANCI_ANAHTARLAR, type YabanciDegerler } from "@/modules/musteri/lib/yabanci-alanlar";
import { KimlikNoKutusu } from "@/modules/musteri/components/kimlik-no-kutusu";
import { dosyaDurumSinifi } from "@/modules/dava-dosyasi/lib/durum-rengi";
import { KunyeSeridi } from "@/core/ui/kunye-seridi";
import { kokpitNoGoster } from "@/modules/dava-dosyasi/lib/kokpit-no";
import { notFound } from "next/navigation";
import { musteriGetir, avukatlariListele } from "@/modules/musteri/lib/queries";
import { irtibatKisisiEkle, musteriAlanlariniGuncelle } from "@/modules/musteri/lib/actions";
import { MusteriSilmeButonu } from "@/modules/musteri/components/musteri-silme-butonu";
import { BagliKisiKarti } from "@/modules/kisi-sirket/bagli-kisi-karti";
import { IrtibatKisisiFormu } from "@/modules/musteri/components/irtibat-kisisi-formu";
import { IrtibatKisileriListesi } from "@/modules/musteri/components/irtibat-kisileri-listesi";
import { musterininDosyalari } from "@/modules/dava-dosyasi/lib/queries";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { Dugme } from "@/core/ui/button";
import { DuzenlenebilirKart, type KartAlani } from "@/core/ui/duzenlenebilir-kart";
import { etiketleriGetir } from "@/core/arayuz-etiketi/queries";
import { telefonErisimDurumu, telefonuMaskele } from "@/modules/musteri/lib/telefon-erisimi";
import { musteriTalepleri } from "@/modules/odeme-talebi/lib/queries";
import { DURUM_ADLARI, talepNo, tlYaz } from "@/modules/odeme-talebi/lib/ortak";
import { TelefonErisimDugmesi } from "@/modules/musteri/components/telefon-erisim-dugmesi";

export default async function MusteriDetaySayfasi({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [musteri, kullanici, dosyalar, avukatlar, etiketler, erisim, odemeTalepleri] = await Promise.all([
    musteriGetir(id),
    mevcutKullanici(),
    musterininDosyalari(id),
    avukatlariListele(),
    etiketleriGetir(),
    telefonErisimDurumu(id),
    musteriTalepleri(id),
  ]);
  if (!musteri) notFound();

  const bugunMs = new Date().getTime();
  const yabanci = musteri.tip.kod === "yabanci";
  const yabanciKayit = yabanci ? await prisma.musteriYabanciBilgi.findUnique({ where: { musteriId: id } }) : null;
  const yabanciDegerler = Object.fromEntries(YABANCI_ANAHTARLAR.map((a) => [a, yabanciKayit?.[a] ?? ""])) as YabanciDegerler;

  const eksikGorevi = await prisma.is.findFirst({ where: { kaynak: `eksik:${id}`, durum: { not: "TAMAMLANDI" } }, select: { id: true } });

  const silmeYetkisiVar = Boolean(kullanici && silebilirMi(kullanici.rol));
  const bilgiAlanlari: KartAlani[] = [
    { anahtar: "telefon", varsayilanEtiket: "Genel Telefon", tip: "metin", deger: musteri.telefon ?? "", gosterim: musteri.telefon ?? "—" },
    { anahtar: "eposta", varsayilanEtiket: "Genel E-posta", tip: "metin", deger: musteri.eposta ?? "", gosterim: musteri.eposta ?? "—" },
    {
      anahtar: "sorumluAvukatId",
      varsayilanEtiket: "Sorumlu Avukat",
      tip: "secim",
      deger: musteri.sorumluAvukatId ?? "",
      gosterim: musteri.sorumluAvukat?.adSoyad ?? "—",
      secenekler: [{ value: "", label: "—" }, ...avukatlar.map((a) => ({ value: a.id, label: a.adSoyad }))],
    },
    { anahtar: "adres", varsayilanEtiket: "Adres", tip: "cokSatir", deger: musteri.adres ?? "", gosterim: musteri.adres ?? "—" },
    {
      anahtar: "notlar",
      varsayilanEtiket: "Notlar",
      tip: "cokSatir",
      deger: musteri.notlar ?? "",
      gosterim: musteri.notlar ? <span className="whitespace-pre-wrap">{musteri.notlar}</span> : "—",
    },
  ];

  // Telefonlar artik rehberde tutulur; eski tek satirlik alan yalniz doluysa gosterilir.
  // Numara maskeliyken eski "Genel Telefon" alani hic gelmesin (ne gorunsun ne kart uzerinden degissin).
  const gorunenAlanlar = bilgiAlanlari.filter((a) => a.anahtar !== "telefon" || (musteri.telefon && erisim.gorebilir));

  return (
    <div className="pt-3">
      <KunyeSeridi className="mb-3 flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">{musteri.adSoyadUnvan}</h1>
          <p className="mt-1 text-sm text-white/55">
            {musteri.tip.etiket} ·{" "}
            <span className="whitespace-nowrap rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-xs text-[#6db8ff]">
              {musteri.durum.etiket}
            </span>
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/kokpit/dava-dosyalari?musteri=${id}`}>
            <Dugme>Dosyaları</Dugme>
          </Link>
          <Link href={`/kokpit/musteriler/${id}/duzenle`}>
            <Dugme varyant="ikincil">Düzenle</Dugme>
          </Link>
          {silmeYetkisiVar && <MusteriSilmeButonu musteriId={id} />}
        </div>
      </KunyeSeridi>

      <div className="mb-3 grid items-start gap-3 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-3">
          {yabanci ? (
            <YabanciKunyesi musteriId={id} degerler={yabanciDegerler} iz={yabanciKayit?.guncelleyen ?? null} geriAlinabilir={!!yabanciKayit?.onceki} bugunMs={bugunMs} />
          ) : (
            <KimlikNoKutusu key={musteri.kimlikNo ?? "bos"} musteriId={id} kimlikNo={musteri.kimlikNo} iz={musteri.kimlikNoIzi} tuzel={musteri.tip.kod === "tuzel_kisi"} gorevAcik={!!eksikGorevi} />
          )}
          <div className="[&>div]:!mb-0">
            <DuzenlenebilirKart
              duz
              etiketOnEki="musteri-detay.genel-bilgiler"
              varsayilanBaslik="Genel Bilgiler"
              etiketler={etiketler}
              alanlar={gorunenAlanlar}
              etiketDuzenleyebilir={silmeYetkisiVar}
              onKaydet={musteriAlanlariniGuncelle.bind(null, id)}
            />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-3">
          {musteri.telefonlar.length > 0 && (
            <div className="glass rounded-2xl px-4 py-3">
              <div className="mb-1 flex flex-wrap items-center gap-3">
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-white/85">Telefonlar</h2>
                {!erisim.gorebilir && <TelefonErisimDugmesi musteriId={id} bekliyor={erisim.bekleyenTalepVar} />}
                {erisim.gorebilir && erisim.bitisZamani && (
                  <span className="text-xs text-white/45">
                    Erişiminiz {new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(erisim.bitisZamani)} tarihine kadar açık
                  </span>
                )}
              </div>
              <div className="divide-y divide-white/[0.06]">
                {musteri.telefonlar.map((t) => (
                  <div key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-sm">
                    {erisim.gorebilir ? (
                      <a href={`tel:${t.telefon.replace(/\s+/g, "")}`} className="font-medium text-white hover:text-[#6db8ff] hover:underline">
                        {t.telefon}
                      </a>
                    ) : (
                      <span className="font-medium text-white/70" title="Numarayı görmek için yönetici onayı gerekir">{telefonuMaskele(t.telefon)}</span>
                    )}
                    {t.telefonTipi && (
                      <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-xs text-white/70">
                        {t.telefonTipi === "CEP" ? "Cep" : "Sabit"}
                      </span>
                    )}
                    {t.aidiyet && <span className="text-white/85">{t.aidiyet}</span>}
                    {t.sifat && <span className="text-white/50">· {t.sifat}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}

          <BagliKisiKarti musteriId={id} />

          <div className="glass rounded-2xl px-4 py-3">
            <h2 className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-white/85">İrtibat Kişileri</h2>
            <IrtibatKisileriListesi
              kisiler={musteri.irtibatKisileri}
              musteriId={id}
              silmeYetkisiVar={silmeYetkisiVar}
              telefonGorunur={erisim.gorebilir}
            />
            <details className="mt-2">
              <summary className="cursor-pointer text-sm font-semibold text-[#6db8ff]">+ Kişi ekle</summary>
              <div className="mt-2">
                <IrtibatKisisiFormu action={irtibatKisisiEkle.bind(null, id)} />
              </div>
            </details>
          </div>
        </div>
      </div>

      <div className="mb-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Dava Dosyaları</h2>
          <Link href={`/kokpit/dava-dosyalari/yeni?musteriId=${id}`}>
            <Dugme varyant="ikincil">+ Yeni Dosya</Dugme>
          </Link>
        </div>
        {dosyalar.length === 0 ? (
          <p className="text-sm text-white/40">Bu müvekkile bağlı dava dosyası yok.</p>
        ) : (
          <div className="glass overflow-x-auto rounded-2xl">
            <table className="w-full text-left text-sm">
              <thead className="text-white/50">
                <tr>
                  <th className="px-4 py-3 font-medium">Kokpit No</th>
                  <th className="px-4 py-3 font-medium">Dosya No</th>
                  <th className="px-4 py-3 font-medium">Tür</th>
                  <th className="px-4 py-3 font-medium">Birim Adı</th>
                  <th className="px-4 py-3 font-medium">Dava Konusu</th>
                  <th className="px-4 py-3 font-medium">Konu</th>
                  <th className="px-4 py-3 font-medium">Durum</th>
                  <th className="px-4 py-3 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {dosyalar.map((dosya) => (
                  <tr key={dosya.id} className="border-t border-white/[0.06] hover:bg-white/[0.04]">
                    <td className="px-4 py-3">
                      <Link
                        href={`/kokpit/dava-dosyalari/${dosya.id}`}
                        className="font-medium text-white hover:text-[#6db8ff] hover:underline"
                      >
                        {kokpitNoGoster(dosya)}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-white/60">{dosya.dosyaNo ?? "—"}</td>
                    <td className="px-4 py-3 text-white/60">{dosya.tur?.etiket ?? "—"}</td>
                    <td className="px-4 py-3 text-white/60">{dosya.birimAdi ?? "—"}</td>
                    <td className="px-4 py-3 text-white/60">{dosya.davaKonusu ?? "—"}</td>
                    <td className="px-4 py-3 text-white/85">{dosya.konu}</td>
                    <td className="px-4 py-3">
                      <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${dosyaDurumSinifi(dosya.durum.kod)}`}>
                        {dosya.durum.etiket}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/kokpit/dava-dosyalari/${dosya.id}`}
                        className="whitespace-nowrap rounded-full bg-[var(--accent-soft)] px-3 py-1 text-xs font-medium text-[#6db8ff] hover:underline"
                      >
                        Dosya Kartı →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="glass mb-4 rounded-2xl px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">Ödeme Talepleri</h2>
            <p className="text-xs text-white/45">Dosya açılmadan önce, dosyadan bağımsız para isteme ({odemeTalepleri.length} talep).</p>
          </div>
          <Link href={`/kokpit/odeme-talebi/yeni?musteriId=${id}`}>
            <Dugme>＋ Ödeme Talebi Oluştur</Dugme>
          </Link>
        </div>
        {odemeTalepleri.length > 0 && (
          <ul className="mt-3 divide-y divide-white/10 text-sm">
            {odemeTalepleri.map((t) => (
              <li key={t.id}>
                <Link href={`/kokpit/odeme-talebi/${t.id}`} className="flex flex-wrap items-center justify-between gap-2 py-1.5 hover:text-white">
                  <span className="text-white/80">{talepNo(t.no, t.tarih)} · {t.konu || "—"}</span>
                  <span className="text-white/55">{DURUM_ADLARI[t.durum]} · {tlYaz(t.toplam)} ₺</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="glass mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
        <div>
          <h2 className="text-base font-semibold text-white">Finansal Kayıtlar</h2>
          <p className="text-xs text-white/45">
            Para trafiği ve tasnif kayıtları Finans modülünden yönetilir ({musteri.paraTrafigi.length}{" "}
            kayıt).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={`/kokpit/finans/musteri-iliskileri/${id}/odeme-talebi`}>
            <Dugme>📄 Müvekkil Hesap Özeti</Dugme>
          </Link>
          <Link href={`/kokpit/finans/musteri-iliskileri/${id}/cari-hesap`}>
            <Dugme varyant="ikincil">Finansal Kayıtları Görüntüle →</Dugme>
          </Link>
        </div>
      </div>
    </div>
  );
}

import type { ReactNode } from "react";
import { cariKodSecenekleri } from "@/modules/dava-dosyasi/lib/cari-kod-secenekleri";
import { secenekleriGetir } from "@/core/secenek/secenek-service";
import { aktifHesaplar } from "@/core/hesap/hesaplar";
import { aktarilabilirTutar, avansDurumu } from "@/modules/dava-dosyasi/lib/avans-durumu";
import type { Kapsam, KapsamOzeti, hesaplariGetir } from "@/modules/dava-dosyasi/lib/cari-sistem";
import { borcEkleSonuclu, harcamayaCevirSonuclu, masrafEkleSonuclu, odemeEkleSonuclu, virmanYapSonuclu } from "@/modules/dava-dosyasi/lib/cari-sistem-actions";
import { HizliGiris, ParaCikisi } from "@/modules/dava-dosyasi/components/ekonomi/hizli-dugmeler";

// Dosya Genel Özeti'nin üstündeki araç çubuğu (muhasebe programlarındaki "hızlı işlem" düğmeleri gibi):
// Düğmeler üç grupta: Para trafiği (giriş / çıkış) · Avans · Borçlandırıcı (vekalet ücreti). Vezne/adliyede para duruyorsa altında satır olarak görünür.
const tl = (n: number) => `${new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(n)} TL`;
const yuvarla = (n: number) => Math.round(n * 100) / 100 + 0;

const Grup = ({ baslik, children }: { baslik: string; children: ReactNode }) => (
  <div className="flex h-full min-h-[6.5rem] flex-col rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
    <p className="mb-2 text-sm font-semibold uppercase tracking-wide text-white/65">{baslik}</p>
    <div className="mt-auto flex min-h-10 flex-wrap items-center gap-2 [&>button]:flex-1 [&>button]:whitespace-nowrap [&>div]:flex-1">{children}</div>
  </div>
);

export async function HizliIslemler({
  kapsam,
  dosyaId,
  ozet,
  hesapNesneleri,
}: {
  kapsam: Kapsam;
  dosyaId: string;
  ozet: KapsamOzeti;
  hesapNesneleri: Awaited<ReturnType<typeof hesaplariGetir>>;
}) {
  const hesaplar = hesapNesneleri.filter((h) => h.aktifMi && h.grup === "MUVEKKIL");
  const adliye = hesapNesneleri.filter((h) => h.aktifMi && h.grup === "ADLIYE" && h.tutulanHesapMi);
  const avans = hesaplar.find((h) => !h.paraHesabiMi && !h.tutulanHesapMi && /avans/i.test(h.ad));
  const vekalet = hesaplar.find((h) => /akdi vekalet/i.test(h.ad) && !h.masrafHesabiMi);
  const harcama = hesaplar.find((h) => h.masrafHesabiMi);
  const bakiye = (id?: string) => ozet.hesaplar.find((o) => o.hesapId === id)?.bakiye ?? 0;

  const bekleyen = yuvarla(Math.max(0, ozet.paraBakiyesi));
  const yazilanVekalet = yuvarla(ozet.hesaplar.find((o) => o.hesapId === vekalet?.id)?.borc ?? 0);
  const avansta = aktarilabilirTutar(ozet.hesaplar.find((o) => o.hesapId === avans?.id), false);
  const yatirmaKaynaklari = [
    ...(avans && avansta > 0.001 ? [{ id: `hesap:${avans.id}`, etiket: `Avanstan (${tl(avansta)} bakiye)` }] : []),
    ...(bekleyen > 0.001 ? [{ id: "dosya", etiket: `Yeni gelen paradan (${tl(bekleyen)})` }] : []),
  ];
  // Gosterilen avans bakiyesi: bekleyen harcamayi karsilamiyorsa eksi (aktarilabilir para yine "avansta").
  const avansBakiyesi = avansDurumu(ozet.hesaplar).durum;
  const duranlar = adliye.map((h) => ({ h, duran: yuvarla(bakiye(h.id)) })).filter((x) => x.duran > 0.001);

  const [yontemSecenekleri, cariKodlar, masrafTurleri, paraHesaplari] = await Promise.all([
    secenekleriGetir("odeme_yontemi"),
    cariKodSecenekleri(),
    secenekleriGetir("masraf_turu"),
    aktifHesaplar(),
  ]);
  const yontemler = yontemSecenekleri.map((y) => ({ id: y.id, etiket: y.etiket }));
  const masrafKodu = cariKodlar.find((k) => k.kod === harcama?.eskiKod);
  const odenenHesap = (paraHesaplari.find((h) => h.varsayilanMi) ?? paraHesaplari[0])?.id;
  const bugun = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());

  return (
    <div className="mb-4">
      <div className="grid grid-cols-1 items-stretch gap-2 sm:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
        <Grup baslik="Para Trafiği">
        <HizliGiris
          birincil
          dugme="+ Para girişi"
          soru="Para girişi"
          eylem={odemeEkleSonuclu.bind(null, kapsam.musteriId)}
          sabit={{ dosyaId }}
          bugun={bugun}
          secimler={[{ ad: "yontemId", soru: "Nasıl geldi?", secenekler: yontemler, varsayilan: yontemler.find((y) => /banka/i.test(y.etiket))?.id ?? yontemler[0]?.id }]}
        />
        <ParaCikisi
          harcama={
            harcama && masrafKodu && odenenHesap
              ? {
                  soru: "Harcama",
                  eylem: masrafEkleSonuclu.bind(null, kapsam.musteriId),
                  sabit: { dosyaId, cariKodId: masrafKodu.id, yansitmaHedefi: "MUVEKKIL" },
                  bugun,
                  secimler: [
                    { ad: "turId", soru: "Ne için?", secenekler: masrafTurleri.map((t) => ({ id: t.id, etiket: t.etiket })), nottaKullan: true },
                    {
                      ad: "hesapId",
                      soru: "Hangi hesaptan ödendi?",
                      secenekler: paraHesaplari.map((h) => ({ id: h.id, etiket: h.sahipAdi ? `${h.ad} — ${h.sahipAdi}` : h.ad })),
                      varsayilan: odenenHesap,
                    },
                  ],
                }
              : undefined
          }
          yatirma={
            yatirmaKaynaklari.length > 0 && adliye.length > 0
              ? {
                  soru: "Yatırma",
                  eylem: virmanYapSonuclu.bind(null, false, kapsam.musteriId, dosyaId),
                  sabit: {},
                  bugun,
                  secimler: [
                    { ad: "hedefHesapId", soru: "Nereye yatırıldı?", secenekler: adliye.map((h) => ({ id: h.id, etiket: h.ad })) },
                    { ad: "kaynak", soru: "Hangi paradan?", secenekler: yatirmaKaynaklari, varsayilan: yatirmaKaynaklari[0].id },
                  ],
                }
              : undefined
          }
          yatirmaYok="Bu dosyada müvekkilin kullanılabilecek bakiyesi yok. Önce gelen parayı kaydedin."
        />
        </Grup>
        {avans && (
          <Grup baslik="Avans">
            <span className="text-sm text-white/80">
              <b className={`font-semibold tabular-nums ${avansBakiyesi < -0.001 ? "text-[#ff7a70]" : "text-white"}`}>{tl(avansBakiyesi)}</b> bakiye
            </span>
            {bekleyen > 0.001 && (
              <HizliGiris
                dugme="+ Avansa ayır"
                soru={`Avansa ayır (en çok ${tl(bekleyen)})`}
                eylem={virmanYapSonuclu.bind(null, false, kapsam.musteriId, dosyaId)}
                sabit={{ hedefHesapId: avans.id, kaynak: "dosya" }}
                bugun={bugun}
              />
            )}
          </Grup>
        )}
        {vekalet && (
          <Grup baslik="Borçlandır">
            <HizliGiris neIcin uyari={yazilanVekalet > 0.001 ? `Bu dosyada zaten ${tl(yazilanVekalet)} vekalet ücreti borcu yazılı. Aynı ücreti ikinci kez yazmayın.` : undefined} dugme="+ Vekalet ücreti" soru="Vekalet ücreti" eylem={borcEkleSonuclu.bind(null, kapsam.musteriId)} sabit={{ dosyaId, hesapId: vekalet.id }} bugun={bugun} />
          </Grup>
        )}
      </div>

      {duranlar.map((x) => (
        <div key={x.h.id} className="mt-2 flex flex-wrap items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-sm text-white">
          <span className="min-w-0 flex-1">
            {x.h.ad}: <b className="tabular-nums">{tl(x.duran)}</b> bakiye
          </span>
          {avans && (
            <HizliGiris
              kucuk
              dugme="Geri geldi"
              soru={`${x.h.ad}: geri gelen (en çok ${tl(x.duran)})`}
              eylem={virmanYapSonuclu.bind(null, false, kapsam.musteriId, dosyaId)}
              sabit={{ hedefHesapId: avans.id, kaynak: `hesap:${x.h.id}` }}
              bugun={bugun}
            />
          )}
          {harcama && (
            <HizliGiris
              kucuk
              dugme="Harcandı"
              soru={`${x.h.ad}: harcanan (en çok ${tl(x.duran)})`}
              eylem={harcamayaCevirSonuclu.bind(null, kapsam.musteriId, dosyaId, harcama.id, x.h.id, x.h.ad)}
              sabit={{}}
              bugun={bugun}
            />
          )}
        </div>
      ))}
    </div>
  );
}

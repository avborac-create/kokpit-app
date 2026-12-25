import Link from "next/link";
import { redirect } from "next/navigation";
import { modulErisimiVarMi } from "@/core/auth/modul-izni";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { prisma } from "@/core/db/prisma";
import { FINANS_MENUSU } from "@/core/finans-menusu";
import { adiVarMi, tahsilatKayitlari } from "@/modules/tahsilat/lib/kayitlar";
import { ArkadaEsitle } from "./arkada-esitle";
import { kasaOzeti } from "./kasa/kasa-veri";
import { tl } from "./tahsilat-yonetimi/bicim";

type Kart = { ad: string; aciklama: string; yol: string };
type Grup = { ad: string; kartlar: Kart[] };

// Hesap mantığına göre gruplama: paranın NEREDE durduğu ve KİME ait olduğu.
const GRUPLAR: Grup[] = [
  {
    ad: "Büronun varlıkları",
    kartlar: [
      { ad: "Para Hesapları", aciklama: "Büro hesabı, nakit kasa ve sigortalı avukatın kişisel hesabı: hangi para nereden çıktı/nereye geldi, büro ile avukat arasındaki mahsup.", yol: "/kokpit/finans/hesaplar" },
    ],
  },
  {
    ad: "Müvekkil emanet hesapları",
    kartlar: [
      { ad: "Müvekkil Finansal İlişkiler", aciklama: "Cari hesaplar: para trafiği, masraf, vekalet, bloke para ve dosya bazlı bakiye takibi.", yol: "/kokpit/finans/musteri-iliskileri" },
      { ad: "İadesi Bekleyen Tutarlar", aciklama: "Dosyalarda artan ve müvekkile geri ödenecek paralar (103 - İade Edilecek Tutarlar): kim, hangi dosya, ne kadar bekliyor.", yol: "/kokpit/finans/iade-bekleyenler" },
      { ad: "Müvekkilden Ödeme İste", aciklama: "Tüm müvekkiller tek panelde: İstendi / Geldi rozetleri ve filtre; formu hazırlayıp WhatsApp ya da Outlook ile gönder.", yol: "/kokpit/finans/odeme-iste" },
      { ad: "Seçili Dosyalar Alacak Raporu", aciklama: "Elle seçtiğiniz dosyaların toplam harcaması ve bu dosyalar yüzünden müvekkillerden olan alacağımız.", yol: "/kokpit/finans/alacak-raporu" },
      { ad: "Müvekkilden İstenen Paralar", aciklama: "İstenen ödemeler: ne zaman istendi, geldi mi, hangi hesaba geldi; para geldi teyidi.", yol: "/kokpit/finans/istenen-paralar" },
    ],
  },
  {
    ad: "Askıdaki tahsilat",
    kartlar: [
      { ad: "Gelen Paralar", aciklama: "Banka listesini yükleyin: gelen paralar taslak tabloya düşer, dosyaya ya da Para Havuzu'na işlenir.", yol: "/kokpit/finans/tahsilat-yonetimi" },
      { ad: "Para Havuzu", aciklama: "Sahibi belli olmayan para önce havuza girilir; avukattan öğrenilince müvekkile ya da dosyaya aktarılır.", yol: "/kokpit/finans/para-havuzu" },
      { ad: "Teyit bekleyen ödemeler", aciklama: "Dekontla girilmiş, muhasebe teyidi bekleyen gelen ödemeler.", yol: "/kokpit/hizli-veri-girisi/para-trafigi" },
    ],
  },
];

export default async function FinansSayfasi() {
  if (!(await modulErisimiVarMi("finans"))) redirect("/kokpit");
  const k = await mevcutKullanici();
  const yonetici = !!k && silebilirMi(k.rol);
  const [kasa, kayitlar, havuzlar, teyitBekleyen] = await Promise.all([
    kasaOzeti(),
    tahsilatKayitlari(),
    prisma.paraHavuzuGirisi.findMany({ select: { tutar: true, dagitimlar: { select: { tutar: true } } } }),
    prisma.gelenOdemeKaydi.count({ where: { durum: "TEYIT_BEKLIYOR" } }),
  ]);
  const havuz = havuzlar.reduce((t, g) => t + Number(g.tutar) - g.dagitimlar.reduce((a, d) => a + Number(d.tutar), 0), 0);
  const buAy = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" }).slice(0, 7);
  const gelen = (liste: string) => tl(kayitlar.reduce((t, k) => t + (k.liste === liste && k.donem === buAy && adiVarMi(k) ? (k.tutar ?? 0) : 0), 0));
  const sayilar: Record<string, string> = {
    "/kokpit/finans/tahsilat-yonetimi/tablo": `Bu ay gelen ${gelen("GENEL")}`,
    "/kokpit/finans/tahsilat-yonetimi/sigorta": `Bu ay gelen ${gelen("SIGORTA")}`,
    "/kokpit/finans/kasa": kasa.sayimVar ? `Kasada ${tl(kasa.bakiye)}` : "Kasa henüz sayılmadı",
  };
  const bekleyen = [havuz > 0.005 && `Para Havuzu'nda ${tl(havuz)}`, teyitBekleyen > 0 && `${teyitBekleyen} teyit bekleyen ödeme`].filter(Boolean).join(", ");

  return (
    <div className="mx-auto max-w-4xl pt-3">
      <h1 className="mb-4 text-2xl font-semibold tracking-tight text-white">Finans</h1>
      <ArkadaEsitle />
      <ul className="glass divide-y divide-white/10 rounded-2xl">
        {FINANS_MENUSU.filter((m) => yonetici || !m.yalnizYonetici).map((m) => (
          <li key={m.yol}>
            {m.aktif ? (
              <Link href={m.yol} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 px-4 py-3.5 hover:bg-white/[0.06]">
                <span>
                  <span className="font-medium text-white">{m.ad}</span>
                  <span className="block text-sm text-white/55">{m.aciklama}</span>
                </span>
                {sayilar[m.yol] && <span className="tabular-nums text-white/85">{sayilar[m.yol]}</span>}
              </Link>
            ) : (
              <span className="flex items-baseline justify-between gap-4 px-4 py-3.5 text-white/45">
                {m.ad}
                <span className="text-sm">Hazırlanıyor</span>
              </span>
            )}
          </li>
        ))}
      </ul>

      <details className="mt-5">
        <summary className="w-fit cursor-pointer text-sm text-white/70 hover:text-white">
          Diğer finans ekranları{bekleyen && <span className="text-[#f2b04c]"> ({bekleyen})</span>}
        </summary>
        <div className="mt-3 flex flex-col gap-5">
          {GRUPLAR.map((g) => (
            <section key={g.ad}>
              <h2 className="mb-1 text-sm font-semibold text-white/80">{g.ad}</h2>
              <ul className="glass divide-y divide-white/10 rounded-2xl">
                {g.kartlar.map((k) => (
                  <li key={k.ad}>
                    <Link href={k.yol} className="block px-4 py-2.5 hover:bg-white/[0.06]">
                      <span className="text-sm font-medium text-white/90">{k.ad}</span>
                      <span className="block text-xs text-white/50">{k.aciklama}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </details>
    </div>
  );
}

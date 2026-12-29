import { turAdi } from "@/modules/dava-dosyasi/lib/harcama-turu";
import { prisma } from "@/core/db/prisma";
import { dosyaEtiketiYaz, kapsamOzeti, muvekkilDosyalari } from "@/modules/dava-dosyasi/lib/cari-sistem";

// Belge duzeni: kalemler (arti), sonra "Odediginiz" (eksi), sonunda odenmesi gereken.
// altSatirlar: kalemin dokumu (ör. hizmet bedelinin anlasma anlasma kirilimi).
export type TalepAltSatiri = { ad: string; tutar: number };
export type TalepSatiri = { baslik: string; aciklama: string; tutar: number; altSatirlar?: TalepAltSatiri[]; grupId?: string };
// Birden fazla dosya dahil edildiginde belge dosya bazli ana baslik / alt satir duzenine gecer.
export type TalepGrubu = { id: string; etiket: string; ayrinti: string };
export const GENEL_GRUP_ID = "genel";
export const GENEL_GRUP_ETIKETI = "Dosyaya bağlı olmayan kalemler";
export type MasrafDokumuSatiri = { dosyaId?: string; dosya: string; karsiTaraf?: string; tarih: string; tur: string; aciklama: string; tutar: number };

// Cari hesabin, belgeyi okuyan musterinin anlayacagi dildeki karsiligi; sira belgedeki siradir.
// Hesap numaralari kurulumda degisebildigi icin hesap ADIYLA eslenir.
const HESAP_ACIKLAMALARI: { ad: RegExp; baslik: string; aciklama: string }[] = [
  { ad: /vekalet|vekâlet/i, baslik: "Hizmet bedeli", aciklama: "" },
  { ad: /harcama/i, baslik: "Adınıza yapılan harcama", aciklama: "Harç, posta, tebligat ve benzeri giderler" },
  { ad: /avans/i, baslik: "İstenen masraf avansı", aciklama: "Dosya giderleri için büroya bırakılması istenen tutar" },
  { ad: /bloke/i, baslik: "Bloke / teminat tutarı", aciklama: "Dosya için ayrı tutulması gereken tutar" },
  { ad: /harç|harc/i, baslik: "Harç", aciklama: "Dosya için yatırılacak harçlar" },
];

const para2 = (n: number) => Math.round(n * 100) / 100;
const tlYaz = (n: number) => `${new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2 }).format(n)} TL`;

// "1.000.000,00 TL üzerinden %5 + %20 KDV"
function nisbiYazi(a: { yuzde: unknown; matrah: unknown; kdvDahilMi: boolean | null; kdvOrani: unknown }) {
  if (a.yuzde === null || a.matrah === null) return "";
  const oran = String(Number(a.yuzde)).replace(".", ",");
  const kdv = a.kdvDahilMi === false ? ` + %${String(Number(a.kdvOrani)).replace(".", ",")} KDV` : a.kdvDahilMi ? " (KDV dahil)" : "";
  return `${tlYaz(Number(a.matrah))} üzerinden %${oran}${kdv}`;
}

// Hizmet bedelinin dokumu: her borclandirma anlasmasinin konusu ve (nisbiyse) neyin yuzdesi oldugu ile yazilir.
async function hizmetDokumu(musteriId: string, hesapId: string, toplam: number, dosyaId?: string): Promise<TalepAltSatiri[] | undefined> {
  const [hareketler, anlasmalar] = await Promise.all([
    prisma.cariHareketi.findMany({
      where: { musteriId, hesapId, yon: "BORC", virmanId: null, ...(dosyaId ? { dosyaId } : { OR: [{ dosyaId: null }, { dosya: { ekonomiDisi: false } }] }) },
      orderBy: [{ tarih: "asc" }, { olusturmaTarihi: "asc" }],
    }),
    prisma.muvekkilAnlasma.findMany({ where: { musteriId, iptalTarihi: null } }),
  ]);
  const kullanilan = new Set<string>();
  const satirlar = hareketler.map((h) => {
    const tutar = Number(h.tutar);
    const a =
      anlasmalar.find((x) => x.borcHareketiId === h.id) ??
      anlasmalar.find((x) => !x.borcHareketiId && !kullanilan.has(x.id) && x.dosyaId === h.dosyaId && Number(x.hizmetBedeli) === tutar);
    if (a) kullanilan.add(a.id);
    const ham = (a?.konu || h.aciklama || "Hizmet bedeli").replace(/^akdi vekalet\s*[—-]\s*/i, "").trim();
    const ad = ham.charAt(0).toLocaleUpperCase("tr") + ham.slice(1);
    const nisbi = a ? nisbiYazi(a) : "";
    return { ad: nisbi ? `${ad} (${nisbi})` : ad, tutar };
  });
  // Dokum toplami kalemle tutmuyorsa (eski kayitlar) kirilim hic yazilmaz.
  return para2(satirlar.reduce((t, x) => t + x.tutar, 0)) === para2(toplam) ? satirlar : undefined;
}

// "Ne kadar isteyelim" onerisi. Her kalem kendi hesabina yazilan borcu gosterir; buronun hesaplar arasi
// mahsuplari belgeye girmez. "Odediginiz" = kalemler toplami - hesaptaki net borc.
export async function odemeTalebiVarsayilanlari(musteriId: string, dosyaId?: string) {
  const [musteri, ozet, mahsupCikislari] = await Promise.all([
    prisma.musteri.findUnique({ where: { id: musteriId }, select: { adSoyadUnvan: true } }),
    kapsamOzeti({ musteriId, dosyaId }),
    prisma.cariHareketi.groupBy({
      by: ["hesapId"],
      where: { musteriId, yon: "BORC", virmanId: { not: null }, ...(dosyaId ? { dosyaId } : { OR: [{ dosyaId: null }, { dosya: { ekonomiDisi: false } }] }) },
      _sum: { tutar: true },
    }),
  ]);
  const mahsup = new Map(mahsupCikislari.map((x) => [x.hesapId, Number(x._sum.tutar ?? 0)]));
  const hesaplar = ozet.hesaplar.filter((h) => h.grup === "MUVEKKIL" && !h.paraHesabiMi && !h.tutulanHesapMi);
  const sira = (ad: string) => {
    const i = HESAP_ACIKLAMALARI.findIndex((t) => t.ad.test(ad));
    return i < 0 ? HESAP_ACIKLAMALARI.length : i;
  };

  const satirlar: TalepSatiri[] = [];
  for (const h of [...hesaplar].sort((a, b) => sira(a.ad) - sira(b.ad))) {
    // Avansta yalniz ACIK talep yazilir (kapanmis talepler tekrar istenmez); talebe karsilik gelip avansta
    // duran para "Odediginiz" icinde gorunsun diye kaleme eklenir.
    const tutar = h.avansta !== undefined ? para2(h.bakiye > 0 ? h.bakiye + h.avansta : 0) : para2(h.borc - (mahsup.get(h.hesapId) ?? 0));
    if (tutar <= 0.009) continue;
    const tanim = HESAP_ACIKLAMALARI[sira(h.ad)];
    const altSatirlar = /vekalet|vekâlet/i.test(h.ad) ? await hizmetDokumu(musteriId, h.hesapId, tutar, dosyaId) : undefined;
    satirlar.push({ baslik: tanim?.baslik ?? h.ad, aciklama: tanim?.aciklama ?? "", tutar, altSatirlar });
  }

  const net = para2(hesaplar.reduce((t, h) => t + h.bakiye, 0) - ozet.paraBakiyesi);
  const odenen = para2(satirlar.reduce((t, x) => t + x.tutar, 0) - net);
  if (Math.abs(odenen) > 0.009) satirlar.push({ baslik: "Ödediğiniz", aciklama: "", tutar: -odenen });

  return { musteriAdi: musteri?.adSoyadUnvan ?? "", satirlar };
}

// Dosya bazli duzen: her dosyanin kendi kalemleri. Dosyaya baglanmamis kayitlar ve dosya gorunumunun
// hesaplama farklari "genel" grupta toplanir; boylece TUM gruplarin toplami, dosya secimi yokken
// hesaplanan toplamla birebir ayni kalir. Ekonomiye dahil tek dosya varsa dosya bazli duzen gerekmez (bos doner).
export async function odemeTalebiGruplari(musteriId: string, genel: TalepSatiri[]): Promise<{ id: string; etiket: string; ayrinti: string; satirlar: TalepSatiri[] }[]> {
  const dosyalar = await muvekkilDosyalari(musteriId);
  if (dosyalar.length < 2) return [];
  const dosyaSatirlari = await Promise.all(dosyalar.map((d) => odemeTalebiVarsayilanlari(musteriId, d.id)));
  const kalan = new Map<string, TalepSatiri>();
  for (const g of genel) kalan.set(g.baslik, { baslik: g.baslik, aciklama: g.aciklama, tutar: g.tutar });
  for (const ds of dosyaSatirlari) {
    for (const g of ds.satirlar) {
      const k = kalan.get(g.baslik) ?? { baslik: g.baslik, aciklama: g.aciklama, tutar: 0 };
      kalan.set(g.baslik, { ...k, tutar: para2(k.tutar - g.tutar) });
    }
  }
  const gruplar = dosyalar.map((d, i) => ({ id: d.id, etiket: d.etiket, ayrinti: d.ayrinti, satirlar: dosyaSatirlari[i].satirlar }));
  const artik = [...kalan.values()].filter((x) => Math.abs(x.tutar) > 0.009);
  if (artik.length > 0) gruplar.push({ id: GENEL_GRUP_ID, etiket: GENEL_GRUP_ETIKETI, ayrinti: "", satirlar: artik });
  return gruplar.filter((g) => g.satirlar.length > 0 || g.id !== GENEL_GRUP_ID);
}

// Isteyen icin eklenebilen masraf dokumu: muvekkile yansitilan masraflar, dosya dosya.
export async function masrafDokumu(musteriId: string, dosyaIdleri?: string[]): Promise<MasrafDokumuSatiri[]> {
  const masraflar = await prisma.dosyaMasrafi.findMany({
    where: { yansitmaHedefi: "MUVEKKIL", ...(dosyaIdleri ? { dosyaId: { in: dosyaIdleri } } : {}), dosya: { muvekkiller: { some: { musteriId } }, ekonomiDisi: false } },
    include: {
      tur: { include: { ust: true } },
      dosya: { select: { kayitNo: true, altSiraNo: true, buroNo: true, dosyaNo: true, birimAdi: true, anaDosya: { select: { kayitNo: true } }, karsiTaraflar: { select: { karsiTaraf: { select: { ad: true } } } } } },
    },
    orderBy: [{ tarih: "asc" }],
  });
  return masraflar.map((m) => ({
    dosyaId: m.dosyaId,
    karsiTaraf: m.dosya.karsiTaraflar.map((k) => k.karsiTaraf.ad).filter(Boolean).join(", ") || undefined,
    // Belgede dosya, birim adi ve esas numarasiyla yazilir (ör. "Bursa 18. İş Mahkemesi 2026/213"); bilgi yoksa KN numarasi.
    dosya: [m.dosya.birimAdi, m.dosya.dosyaNo].filter(Boolean).join(" ") || dosyaEtiketiYaz(m.dosya),
    tarih: m.tarih.toISOString().slice(0, 10),
    tur: turAdi(m),
    aciklama: m.aciklama,
    tutar: para2(Number(m.tutar)),
  }));
}

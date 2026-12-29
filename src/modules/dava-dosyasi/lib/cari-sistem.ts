import type { AlacakDuzenleme } from "./odeme-asamasi";
import { turAdi } from "@/modules/dava-dosyasi/lib/harcama-turu";
import { prisma } from "@/core/db/prisma";
import { avansAkisi, masrafHesabiSayilir, type AvansOlayi } from "./avans-durumu";
import { dosyaKisaNo } from "@/modules/dava-dosyasi/lib/kokpit-no";
import { dosyaAgaciCariHesapOzeti } from "@/modules/dava-dosyasi/lib/queries";

// MUVEKKIL + DOSYA EKONOMISI (on muhasebe mantigi)
//
// Hesaplar (CariHesap): 100 Para Trafigi, 101 Akdi Vekalet, 102 Harcama,
// 103 Bloke Para ... admin yenisini ekleyebilir. AYNI hesaplar iki duzeyde:
//   - Muvekkil duzeyi: muvekkilin TUM dosyalarinin satirlari (her satir hangi
//     dosyaya ait oldugunu tasir),
//   - Dosya duzeyi: yalniz o dosyanin satirlari.
// Tek kayit iki yerde gorunur; hicbir tutar iki kere girilmez.
//
// Bakiye KAYITLARDAN hesaplanir (elle formul yok, satir siniri yok):
//   Para Trafigi: Alacak - Borc (dagitilmamis para)
//   Diger hesaplar: Borc - Alacak (muvekkilin kalan borcu)
// Net = Σ diger hesap bakiyeleri - Para Trafigi bakiyesi
//   (pozitifse muvekkil bize borclu, negatifse lehine fazla/bekleyen para var).

// grupId: Grup Dosya (Dosya Kumesi) kapsami - muvekkil duzeyi gibi calisir ama yalniz
// o gruptaki dosyalarin kayitlarini toplar. dosyaId ile birlikte kullanilmaz.
export type Kapsam = { musteriId: string; dosyaId?: string; grupId?: string };

export type SatirSilme =
  | { tip: "hareket"; id: string }
  | { tip: "virman"; id: string }
  | { tip: "masraf"; id: string }
  | { tip: "avansAktarimi"; id: string }
  | { tip: "adliBirim"; id: string }
  | { tip: "karsiTarafAlacagi"; id: string };

export type DefterSatiri = {
  id: string;
  tarih: Date;
  dosyaId: string | null;
  dosyaEtiketi: string | null;
  aciklama: string;
  borc: number;
  alacak: number;
  silme?: SilmeKaynagi;
  // Para Trafigi'ne gelen odemenin sekli (Nakit / Banka / ...)
  odemeYontemi?: string;
  // Virmanda kullanicinin yazdigi not (satirda gizli, "Detay" ile acilir)
  detayNotu?: string;
  // Para borcludan (karsi taraftan) gelmisse
  borcludan?: boolean;
  duzenleHref?: string;
  // Tarih kesin degil: giris tarihi yazildi, teyit edilecek
  tarihTeyit?: boolean;
  // Karsi taraf alacagi satirinda "tahsil edildi / edilmedi" degistirme dugmesi
  tahsilDegistir?: AlacakDuzenleme;
  // Defterde sayfa acmadan (yerinde) duzenleme icin; virmanda yalniz tarih + tutar
  duzenle?: SatirDuzenleme;
  turetilmis?: boolean;
  // Avans hesabi satiri: yuruyen bakiye bu turlere gore hesaplanir (bkz. avans-durumu).
  avansOlayi?: AvansOlayi["tur"];
  // Para Trafigi'nde gelen para satiri: bu paradan mahsup/virmanla ayrilan tutar ve kalan (yalniz 'hangi gelen paradan' secilerek yapilan islemler).
  mahsupEdilen?: number;
  mahsupKalan?: number;
  // Kaydin girildigi an: ayni tarihli satirlar girilme sirasina gore dizilir (yeni kayit en altta).
  olusturma?: Date;
};
export type SatirDuzenleme = {
  tip: "hareket" | "virman";
  id: string;
  tarih: string;
  tutar: number;
  aciklama: string;
  yontemId?: string;
  borcludan?: boolean;
  tarihTeyit?: boolean;
};
type SilmeKaynagi = SatirSilme;

export type HesapOzeti = {
  hesapId: string;
  no: number;
  ad: string;
  paraHesabiMi: boolean;
  masrafHesabiMi: boolean;
  grup: "MUVEKKIL" | "BORCLU" | "ADLIYE";
  // Ucuncu kisi/kurumda tutulan para (adliye teminati/harcamasi): bakiye = Alacak - Borc
  tutulanHesapMi: boolean;
  // Muvekkile iade edilecek para hesabi (109): "tutulan" sayilir ama adliye toplamina girmez.
  iadeHesabiMi: boolean;
  tur: "OZEL" | "BORCLANDIRICI" | "MUVEKKIL_VARLIGI" | null;
  varlikTuru: string | null;
  borc: number;
  alacak: number;
  bakiye: number;
  // Yalniz muvekkil Avans hesabinda: avansta fiilen duran para (bakiye = istenen avans ya da eksi duran para).
  avansta?: number;
};

export type KapsamOzeti = {
  hesaplar: HesapOzeti[];
  paraBakiyesi: number;
  digerBorclar: number;
  // Adliyede vb. tutulan toplam (muvekkilin borcu sayilmaz, netten dusulmez)
  tutulanToplam: number;
  // 109 hesabinda muvekkile iade edilmeyi bekleyen toplam
  iadeBekleyen: number;
  net: number;
};

const sayi = (v: unknown) => Number(v ?? 0);

// Dosya gorunumunde Para Trafigi'ne "muvekkil havuzundan aktarim" ALACAGI turetilir. Ancak
// dosyanin KENDI etiketli odemesi (Alacak - havuzsuz Borc) varsa havuz borcunun once o
// karsilar; yalniz karsilanmayan kismi havuzdan gelmis sayilir. Aksi halde ayni para hem
// dosyaya etiketli odeme hem havuz aktarimi olarak iki kere sayilirdi.
export function havuzTuretilenAlacak(t: { alacak: number; borcHavuzsuz: number; borcHavuz: number }) {
  const kendi = Math.max(0, t.alacak - t.borcHavuzsuz);
  return Math.max(0, Math.round((t.borcHavuz - kendi) * 100) / 100);
}

// Ayni hesabin tek tek havuz kaynakli BORC satirlari icin turetilen alacak (defter gorunumu).
export function havuzTuretimleri(
  hareketler: { id: string; tarih: Date; yon: string; tutar: unknown; havuzKaynakli: boolean }[],
) {
  let kendi = 0;
  for (const h of hareketler) {
    if (h.yon === "ALACAK") kendi += sayi(h.tutar);
    else if (!h.havuzKaynakli) kendi -= sayi(h.tutar);
  }
  kendi = Math.max(0, kendi);
  const sonuc = new Map<string, number>();
  const havuzlu = hareketler.filter((h) => h.yon === "BORC" && h.havuzKaynakli).sort((a, b) => a.tarih.getTime() - b.tarih.getTime());
  for (const h of havuzlu) {
    const tutar = sayi(h.tutar);
    const karsilanan = Math.min(kendi, tutar);
    kendi -= karsilanan;
    const kalan = Math.round((tutar - karsilanan) * 100) / 100;
    if (kalan > 0.001) sonuc.set(h.id, kalan);
  }
  return sonuc;
}

// Eski ParaTrafigiDagitimi kullanim amaclarinin karsilik geldigi eski cari kod.
const ESKI_DAGITIM_AMACI_KODU: Record<string, string> = {
  gecmis_masraf: "masraf_hesabi",
  dosya_avansi: "masraf_hesabi",
  vekalet_ucreti_odeme: "akdi_vekalet_hesabi",
};

const dosyaSecimi = {
  select: { id: true, kayitNo: true, altSiraNo: true, buroNo: true, dosyaNo: true, anaDosya: { select: { kayitNo: true } } },
} as const;

export function dosyaEtiketiYaz(d: {
  kayitNo: number;
  altSiraNo?: number | null;
  buroNo: string | null;
  dosyaNo: string | null;
  anaDosya?: { kayitNo: number } | null;
}) {
  return `${dosyaKisaNo(d)}${d.dosyaNo ? ` · ${d.dosyaNo}` : ""}`;
}

export async function hesaplariGetir(hepsi = false) {
  return prisma.cariHesap.findMany({
    where: hepsi ? {} : { aktifMi: true },
    orderBy: { no: "asc" },
  });
}

export async function kapsamDosyaIdleri(kapsam: Kapsam): Promise<string[]> {
  if (kapsam.dosyaId) return [kapsam.dosyaId];
  const dosyalar = await prisma.davaDosyasi.findMany({
    where: {
      muvekkiller: { some: { musteriId: kapsam.musteriId } },
      ekonomiDisi: false,
      ...(kapsam.grupId ? { uyusmazlikGrubuId: kapsam.grupId } : {}),
    },
    select: { id: true },
  });
  return dosyalar.map((d) => d.id);
}

// Avanstan cikan mahsuplarin karsi hesabi: masrafa mi, baska yere mi gitti?
async function virmanHedefleri(satirlar: { yon: string; virmanId: string | null }[]) {
  const idler = satirlar.flatMap((x) => (x.yon === "BORC" && x.virmanId ? [x.virmanId] : []));
  const karsilar = idler.length
    ? await prisma.cariHareketi.findMany({ where: { virmanId: { in: idler }, yon: "ALACAK" }, select: { virmanId: true, hesap: true } })
    : [];
  return new Map(karsilar.map((k) => [k.virmanId, masrafHesabiSayilir(k.hesap)]));
}

function avansOlayTuru(x: { yon: string; virmanId: string | null }, hedefler: Map<string | null, boolean>): AvansOlayi["tur"] {
  if (x.yon === "ALACAK") return "giris";
  if (!x.virmanId) return "talep";
  return hedefler.get(x.virmanId) ? "harcama" : "cikis";
}

// Hesap bazinda Borc/Alacak/Bakiye (groupBy ile; satirlari tek tek cekmez).
export async function kapsamOzeti(kapsam: Kapsam): Promise<KapsamOzeti> {
  const dosyaIdleri = await kapsamDosyaIdleri(kapsam);
  const hareketKosulu = {
    musteriId: kapsam.musteriId,
    ...(kapsam.dosyaId
      ? { dosyaId: kapsam.dosyaId }
      : kapsam.grupId
        ? { dosya: { ekonomiDisi: false, uyusmazlikGrubuId: kapsam.grupId } }
        : { OR: [{ dosyaId: null }, { dosya: { ekonomiDisi: false } }] }),
  };
  const [hesaplar, hareketler, masraflar, eskiOzet] = await Promise.all([
    hesaplariGetir(),
    prisma.cariHareketi.groupBy({ by: ["hesapId", "yon", "havuzKaynakli"], where: hareketKosulu, _sum: { tutar: true } }),
    prisma.dosyaMasrafi.groupBy({
      by: ["cariKodId"],
      where: { dosyaId: { in: dosyaIdleri }, yansitmaHedefi: "MUVEKKIL" },
      _sum: { tutar: true },
    }),
    dosyaAgaciCariHesapOzeti(dosyaIdleri),
  ]);

  const cariKodlar = await prisma.secenekDegeri.findMany({
    where: { id: { in: masraflar.map((m) => m.cariKodId) } },
    select: { id: true, kod: true },
  });
  const kodOf = new Map(cariKodlar.map((k) => [k.id, k.kod]));
  const masrafByKod = new Map<string, number>();
  for (const m of masraflar) {
    const kod = kodOf.get(m.cariKodId);
    if (kod) masrafByKod.set(kod, (masrafByKod.get(kod) ?? 0) + sayi(m._sum.tutar));
  }
  const eskiByKod = new Map(eskiOzet.map((o) => [o.cariKod.kod, o]));

  const ozetler: HesapOzeti[] = hesaplar.map((h) => {
    let borc = 0;
    let alacak = 0;
    for (const x of hareketler) {
      if (x.hesapId !== h.id) continue;
      if (x.yon === "BORC") borc += sayi(x._sum.tutar);
      else alacak += sayi(x._sum.tutar);
    }
    if (h.paraHesabiMi && kapsam.dosyaId) {
      // Dosya gorunumu: havuzdan yapilan virmanlar (dosyanin kendi odemesiyle karsilanmayan kisim) ALACAK turetilir.
      const topla = (havuzMu: boolean, yon: string) =>
        hareketler.reduce(
          (t, x) => t + (x.hesapId === h.id && x.yon === yon && x.havuzKaynakli === havuzMu ? sayi(x._sum.tutar) : 0),
          0,
        );
      alacak += havuzTuretilenAlacak({ alacak: topla(false, "ALACAK"), borcHavuzsuz: topla(false, "BORC"), borcHavuz: topla(true, "BORC") });
    }
    if (h.eskiKod) {
      borc += (masrafByKod.get(h.eskiKod) ?? 0) + (eskiByKod.get(h.eskiKod)?.gidenAktarim ?? 0);
      alacak += (eskiByKod.get(h.eskiKod)?.tasnifToplami ?? 0) + (eskiByKod.get(h.eskiKod)?.gelenAktarim ?? 0);
    }
    return {
      hesapId: h.id,
      no: h.no,
      ad: h.ad,
      paraHesabiMi: h.paraHesabiMi,
      masrafHesabiMi: h.masrafHesabiMi,
      grup: h.grup,
      tutulanHesapMi: h.tutulanHesapMi,
      iadeHesabiMi: h.iadeHesabiMi,
      tur: h.tur,
      varlikTuru: h.varlikTuru,
      borc,
      alacak,
      bakiye: h.paraHesabiMi || h.tutulanHesapMi ? alacak - borc : borc - alacak,
    };
  });

  for (const o of ozetler) {
    if (o.grup !== "MUVEKKIL" || o.paraHesabiMi || o.tutulanHesapMi || !/avans/i.test(o.ad)) continue;
    const satirlar = await prisma.cariHareketi.findMany({
      where: { ...hareketKosulu, hesapId: o.hesapId },
      orderBy: [{ tarih: "asc" }, { olusturmaTarihi: "asc" }],
      select: { yon: true, tutar: true, virmanId: true },
    });
    const hedefler = await virmanHedefleri(satirlar);
    const son = avansAkisi(satirlar.map((x) => ({ tur: avansOlayTuru(x, hedefler), tutar: sayi(x.tutar) }))).at(-1);
    o.bakiye = son?.bakiye ?? 0;
    o.avansta = son?.avansta ?? 0;
  }

  const paraBakiyesi = ozetler.filter((o) => o.paraHesabiMi && o.grup === "MUVEKKIL").reduce((t, o) => t + o.bakiye, 0);
  const digerBorclar = ozetler.filter((o) => !o.paraHesabiMi && !o.tutulanHesapMi).reduce((t, o) => t + o.bakiye, 0);
  const tutulanToplam = ozetler.filter((o) => o.tutulanHesapMi && !o.iadeHesabiMi).reduce((t, o) => t + o.bakiye, 0);
  const iadeBekleyen = ozetler.filter((o) => o.iadeHesabiMi).reduce((t, o) => t + o.bakiye, 0);
  return { hesaplar: ozetler, paraBakiyesi, digerBorclar, tutulanToplam, iadeBekleyen, net: digerBorclar - paraBakiyesi };
}

// Virman satirinin okunur aciklamasi. Kayitta "<no>-<AD> VİRMAN[ — not]" yazar ve
// diger taraftaki hesabi gosterir: ALACAK satirinda para o hesaptan GELMISTIR,
// BORC satirinda o hesaba AKTARILMISTIR. Eski ve yeni kayitlar ayni sekilde cozulur.
// Sade bicim: "VİRMAN / GİDEN" + alt satirda karsi hesap; kullanici notu "Detay" icinde gosterilir.
// Karsi hesap bir muvekkil BORC hesabiysa (Akdi Vekalet, Harcama vb.) satir "virman" degil, neye odendigini soyler:
//  - para hesabinda (giden): "BORÇLANDIRICI İŞLEM: AKDİ VEKALET" + "→ 102-AKDİ VEKALET hesabına ödendi"
//  - borc hesabinda (gelen): "ÖDEME (Para Trafiğinden)" + "← 101-PARA TRAFİĞİ"
// Diger virmanlar (adliye, iade, hesaplar/dosyalar arasi) eski "VİRMAN / GİDEN-GELEN" yazisini korur.
type HesapTuru = { para: boolean; tutulan: boolean; borclandirici: boolean };
// Kayitli metindeki "<no>-<AD> VİRMAN" basligini karsi hesabin GUNCEL kodu ve adiyla degistirir (kod/ad esnek).
const VIRMAN_BASLIGI = /^\d{3}\s*-.*? v[iİ]rman(?=$| — )/i;
export function virmanBasligiYenile(aciklama: string, karsi: { no: number; ad: string }) {
  return aciklama.replace(VIRMAN_BASLIGI, () => `${karsi.no}-${karsi.ad.toLocaleUpperCase("tr-TR")} VİRMAN`);
}
function virmanAciklamasi(ham: string, yon: string, turler?: Map<number, HesapTuru>, kendiBorcMu = false): { metin: string; not?: string } {
  const e = ham.match(/^(.+?) v[iİ]rman(?: — ([\s\S]*))?$/i);
  if (!e) return { metin: ham };
  const karsi = e[1].toLocaleUpperCase("tr-TR");
  const m = karsi.match(/^(\d+)\s*-\s*(.+)$/);
  const tur = m ? turler?.get(Number(m[1])) : undefined;
  if (m && tur?.borclandirici && yon === "BORC") {
    return { metin: `MAHSUP: ${m[2]}`, not: e[2] || undefined };
  }
  // Borc hesabina giren para o borca sayilmistir (mahsup); borc olmayan hesaba (avans, adliye) giren para virmandir.
  if (yon === "ALACAK" && kendiBorcMu) {
    return { metin: tur?.para ? "MAHSUP (Para Trafiğinden)" : `MAHSUP: ${karsi}`, not: e[2] || undefined };
  }
  // Yalniz karsi hesap yazilir; paranin yonu Borc/Alacak sutunundan okunur.
  const metin = `VİRMAN: ${karsi}`;
  return { metin, not: e[2] || undefined };
}

// Tek hesabin defteri: kapsamdaki tum satirlar (kronolojik siralanmak uzere).
export async function hesapDefteri(kapsam: Kapsam, hesap: { id: string; paraHesabiMi: boolean; eskiKod: string | null; no?: number | string; ad?: string }) {
  const dosyaIdleri = await kapsamDosyaIdleri(kapsam);
  const hareketKosulu = {
    musteriId: kapsam.musteriId,
    hesapId: hesap.id,
    ...(kapsam.dosyaId
      ? { dosyaId: kapsam.dosyaId }
      : kapsam.grupId
        ? { dosya: { ekonomiDisi: false, uyusmazlikGrubuId: kapsam.grupId } }
        : { OR: [{ dosyaId: null }, { dosya: { ekonomiDisi: false } }] }),
  };
  const musteriBazli = !kapsam.dosyaId;

  const [hareketler, masraflar, eskiTasnif, eskiDagitim, gelenler, gidenler] = await Promise.all([
    prisma.cariHareketi.findMany({ where: hareketKosulu, include: { dosya: dosyaSecimi, odemeYontemi: true } }),
    hesap.eskiKod
      ? prisma.dosyaMasrafi.findMany({
          where: { dosyaId: { in: dosyaIdleri }, yansitmaHedefi: "MUVEKKIL", cariKod: { kod: hesap.eskiKod } },
          include: { tur: { include: { ust: true } }, dosya: dosyaSecimi },
        })
      : Promise.resolve([]),
    hesap.eskiKod
      ? prisma.paraTrafigiTasnif.findMany({
          where: {
            cariKod: { kod: hesap.eskiKod },
            paraTrafigi: {
              durum: { kod: "tahsil_edildi" },
              dosyalar: { some: { dosyaId: { in: dosyaIdleri } } },
              dagitimlar: { none: {} },
            },
          },
          include: { paraTrafigi: { include: { tip: true, dosyalar: { include: { dosya: dosyaSecimi } } } } },
        })
      : Promise.resolve([]),
    hesap.eskiKod
      ? prisma.paraTrafigiDagitimi.findMany({
          where: { dosyaId: { in: dosyaIdleri }, paraTrafigi: { durum: { kod: "tahsil_edildi" } } },
          include: { kullanimAmaci: true, paraTrafigi: { include: { tip: true } }, dosya: dosyaSecimi },
        })
      : Promise.resolve([]),
    hesap.eskiKod
      ? prisma.dosyaAvansAktarimi.findMany({
          where: { hedefDosyaId: { in: dosyaIdleri }, kaynakDosyaId: { notIn: musteriBazli ? dosyaIdleri : [] }, cariKod: { kod: hesap.eskiKod } },
          include: { kaynakDosya: dosyaSecimi, hedefDosya: dosyaSecimi },
        })
      : Promise.resolve([]),
    hesap.eskiKod
      ? prisma.dosyaAvansAktarimi.findMany({
          where: { kaynakDosyaId: { in: dosyaIdleri }, hedefDosyaId: { notIn: musteriBazli ? dosyaIdleri : [] }, cariKod: { kod: hesap.eskiKod } },
          include: { kaynakDosya: dosyaSecimi, hedefDosya: dosyaSecimi },
        })
      : Promise.resolve([]),
  ]);

  const hesapTurleri = new Map<number, HesapTuru>(
    (await prisma.cariHesap.findMany({ select: { no: true, ad: true, paraHesabiMi: true, tutulanHesapMi: true, grup: true } })).map((h) => [
      h.no,
      { para: h.paraHesabiMi, tutulan: h.tutulanHesapMi, borclandirici: !h.paraHesabiMi && !h.tutulanHesapMi && h.grup === "MUVEKKIL" && !/avans/i.test(h.ad) },
    ]),
  );
  // Virman satirinda karsi hesap, kayitli metinden degil eslesen satirdan okunur; kod degisse de dogru gorunur.
  const virmanIdleri = hareketler.flatMap((h) => (h.virmanId ? [h.virmanId] : []));
  const karsiSatirlar = virmanIdleri.length
    ? await prisma.cariHareketi.findMany({
        where: { virmanId: { in: virmanIdleri }, hesapId: { not: hesap.id } },
        select: { virmanId: true, yon: true, hesap: { select: { no: true, ad: true } } },
      })
    : [];
  const guncelAciklama = (h: { virmanId: string | null; yon: string; aciklama: string | null }) => {
    const karsi = karsiSatirlar.find((x) => x.virmanId === h.virmanId && x.yon !== h.yon);
    return karsi ? virmanBasligiYenile(h.aciklama ?? "", karsi.hesap) : (h.aciklama ?? "");
  };
  const satirlar: DefterSatiri[] = [];
  const avansHedefleri = /avans/i.test(hesap.ad ?? "") && !hesap.paraHesabiMi ? await virmanHedefleri(hareketler) : null;
  const turetilenler = kapsam.dosyaId && hesap.paraHesabiMi ? havuzTuretimleri(hareketler) : new Map<string, number>();
  const etiket = (d: Parameters<typeof dosyaEtiketiYaz>[0] | null | undefined) => (d ? dosyaEtiketiYaz(d) : null);

  // Kismi mahsup takibi: gelen paradan hangi tutarlar ayrildi.
  const ayrilanlar = new Map<string, number>();
  const gelenOdemeler = new Map(hareketler.filter((x) => x.yon === "ALACAK").map((x) => [x.id, x]));
  for (const x of hareketler) {
    if (x.yon === "BORC" && x.kaynakHareketId) ayrilanlar.set(x.kaynakHareketId, (ayrilanlar.get(x.kaynakHareketId) ?? 0) + sayi(x.tutar));
  }
  for (const h of hareketler) {
    const virmanMi = Boolean(h.virmanId);
    const kaynakOdeme = h.kaynakHareketId ? gelenOdemeler.get(h.kaynakHareketId) : undefined;
    const ayrilan = hesap.paraHesabiMi && h.yon === "ALACAK" ? (ayrilanlar.get(h.id) ?? 0) : undefined;
    // Havuzdan aktarim ALACAGI, ayni tarihli BORC virman satirindan once gelir (bakiye eksiye dusmesin).
    const turetilen = turetilenler.get(h.id);
    if (turetilen) {
      satirlar.push({
        id: `turetilmis-${h.id}`,
        tarih: h.tarih,
        dosyaId: h.dosyaId,
        dosyaEtiketi: etiket(h.dosya),
        aciklama: "MÜVEKKİL HAVUZUNDAN AKTARIM",
        borc: 0,
        alacak: turetilen,
        turetilmis: true,
        olusturma: new Date(h.olusturmaTarihi.getTime() - 1),
      });
    }
    satirlar.push({
      id: `hareket-${h.id}`,
      tarih: h.tarih,
      dosyaId: h.dosyaId,
      dosyaEtiketi: etiket(h.dosya),
      aciklama: virmanMi
        ? virmanAciklamasi(guncelAciklama(h), h.yon, hesapTurleri, hesapTurleri.get(Number(hesap.no))?.borclandirici ?? false).metin +
          (kaynakOdeme ? `
← ${kaynakOdeme.tarih.toLocaleDateString("tr-TR")} tarihli gelen para` : "")
        : (h.aciklama ?? ""),
      mahsupEdilen: ayrilan !== undefined ? Math.round(ayrilan * 100) / 100 : undefined,
      mahsupKalan: ayrilan !== undefined ? Math.round((sayi(h.tutar) - ayrilan) * 100) / 100 : undefined,
      detayNotu: virmanMi ? virmanAciklamasi(guncelAciklama(h), h.yon, hesapTurleri, hesapTurleri.get(Number(hesap.no))?.borclandirici ?? false).not : undefined,
      odemeYontemi: h.odemeYontemi?.etiket,
      borcludan: h.borcludanMi,
      tarihTeyit: h.tarihTeyitGerekli,
      avansOlayi: avansHedefleri ? avansOlayTuru(h, avansHedefleri) : undefined,
      borc: h.yon === "BORC" ? sayi(h.tutar) : 0,
      alacak: h.yon === "ALACAK" ? sayi(h.tutar) : 0,
      olusturma: h.olusturmaTarihi,
      silme: virmanMi ? { tip: "virman", id: h.virmanId! } : { tip: "hareket", id: h.id },
      duzenleHref: virmanMi ? undefined : `/kokpit/finans/musteri-iliskileri/${kapsam.musteriId}/hareket/${h.id}/duzenle`,
      duzenle: {
        tip: virmanMi ? "virman" : "hareket",
        id: virmanMi ? h.virmanId! : h.id,
        tarih: h.tarih.toISOString().slice(0, 10),
        tutar: sayi(h.tutar),
        // Virmanda otomatik metin korunur; yalniz " — " sonrasi kullanici notu duzenlenir.
        aciklama: virmanMi ? (h.aciklama ?? "").split(" — ").slice(1).join(" — ") : (h.aciklama ?? ""),
        yontemId: h.odemeYontemiId ?? undefined,
        borcludan: h.borcludanMi,
        tarihTeyit: h.tarihTeyitGerekli,
      },
    });
  }
  for (const m of masraflar) {
    satirlar.push({
      id: `masraf-${m.id}`,
      tarih: m.tarih,
      dosyaId: m.dosyaId,
      dosyaEtiketi: etiket(m.dosya),
      aciklama: `${[turAdi(m), m.aciklama].filter(Boolean).join(" — ")}`,
      tarihTeyit: m.tarihTeyitGerekli,
      borc: sayi(m.tutar),
      alacak: 0,
      silme: { tip: "masraf", id: m.id },
      duzenleHref: `/kokpit/dava-dosyalari/${m.dosyaId}/masraflar/${m.id}/duzenle`,
    });
  }
  for (const t of eskiTasnif) {
    const dosya = t.paraTrafigi.dosyalar.find((d) => dosyaIdleri.includes(d.dosyaId))?.dosya;
    satirlar.push({
      id: `eski-tasnif-${t.id}`,
      tarih: t.paraTrafigi.tarih,
      dosyaId: dosya?.id ?? null,
      dosyaEtiketi: etiket(dosya),
      aciklama: `Eski kayıt — ${t.paraTrafigi.tip.etiket}`,
      borc: 0,
      alacak: sayi(t.tutar),
    });
  }
  for (const d of eskiDagitim) {
    if (ESKI_DAGITIM_AMACI_KODU[d.kullanimAmaci.kod] !== hesap.eskiKod) continue;
    satirlar.push({
      id: `eski-dagitim-${d.id}`,
      tarih: d.paraTrafigi.tarih,
      dosyaId: d.dosyaId,
      dosyaEtiketi: etiket(d.dosya),
      aciklama: `Eski kayıt — ${d.paraTrafigi.tip.etiket} (${d.kullanimAmaci.etiket})`,
      borc: 0,
      alacak: sayi(d.tutar),
    });
  }
  for (const a of gelenler) {
    satirlar.push({
      id: `gelen-${a.id}`,
      tarih: a.tarih,
      dosyaId: a.hedefDosyaId,
      dosyaEtiketi: etiket(a.hedefDosya),
      aciklama: `Avans aktarımı: ${dosyaKisaNo(a.kaynakDosya)} dosyasından — ${a.aciklama}`,
      borc: 0,
      alacak: sayi(a.tutar),
      silme: { tip: "avansAktarimi", id: a.id },
    });
  }
  for (const a of gidenler) {
    satirlar.push({
      id: `giden-${a.id}`,
      tarih: a.tarih,
      dosyaId: a.kaynakDosyaId,
      dosyaEtiketi: etiket(a.kaynakDosya),
      aciklama: `Avans aktarımı: ${dosyaKisaNo(a.hedefDosya)} dosyasına — ${a.aciklama}`,
      borc: sayi(a.tutar),
      alacak: 0,
      silme: { tip: "avansAktarimi", id: a.id },
    });
  }
  // Ayni gun: once girilme sirasi (yeni kayit altta); esitlikte para hesabinda gelen para (ALACAK), digerlerinde BORC once.
  const once = (x: { borc: number; alacak: number }) => (hesap.paraHesabiMi ? (x.alacak > 0 ? 0 : 1) : x.borc > 0 ? 0 : 1);
  const an = (x: DefterSatiri) => (x.olusturma ?? x.tarih).getTime();
  satirlar.sort((a, b) => a.tarih.getTime() - b.tarih.getTime() || an(a) - an(b) || once(a) - once(b));
  // Eski kayitlar ("hangi gelen paradan" bilgisi olmayan mahsup/virmanlar): ekranda eskiden yeniye eslestirilir; veriye yazilmaz.
  if (hesap.paraHesabiMi) {
    const gelenSatirlar = satirlar.filter((x) => x.mahsupKalan !== undefined);
    const bagsiz = hareketler
      .filter((x) => x.yon === "BORC" && x.virmanId && !x.kaynakHareketId)
      .sort((a, b) => a.tarih.getTime() - b.tarih.getTime() || a.olusturmaTarihi.getTime() - b.olusturmaTarihi.getTime());
    for (const x of bagsiz) {
      let ihtiyac = sayi(x.tutar);
      for (const g of gelenSatirlar) {
        if (ihtiyac <= 0.001) break;
        const bos = g.mahsupKalan ?? 0;
        if (bos <= 0.001) continue;
        const pay = Math.min(bos, ihtiyac);
        g.mahsupKalan = bos - pay;
        g.mahsupEdilen = (g.mahsupEdilen ?? 0) + pay;
        ihtiyac -= pay;
      }
    }
    for (const g of gelenSatirlar) {
      g.mahsupKalan = Math.round((g.mahsupKalan ?? 0) * 100) / 100;
      g.mahsupEdilen = Math.round((g.mahsupEdilen ?? 0) * 100) / 100;
    }
  }
  return satirlar;
}

// Muvekkilin dosyalari (sayfa sekmeleri ve secim kutulari icin).
export async function muvekkilDosyalari(musteriId: string) {
  const dosyalar = await prisma.davaDosyasi.findMany({
    where: { muvekkiller: { some: { musteriId } }, ekonomiDisi: false },
    select: {
      ...dosyaSecimi.select,
      konu: true,
      birimAdi: true,
      davaKonusu: true,
      uyusmazlikGrubuId: true,
      uyusmazlikGrubu: { select: { ad: true } },
      karsiTaraflar: { select: { karsiTaraf: { select: { ad: true } } } },
    },
    orderBy: { olusturmaTarihi: "asc" },
  });
  return dosyalar.map((d) => {
    const mahkeme = [d.birimAdi, d.dosyaNo].filter(Boolean).join(" ");
    const konu = d.davaKonusu || d.konu;
    const taraflar = d.karsiTaraflar.map((k) => k.karsiTaraf.ad).filter(Boolean);
    const ayrinti = [mahkeme, konu && `Konu: ${konu}`, taraflar.length > 0 && `Karşı taraf: ${taraflar.join(", ")}`]
      .filter(Boolean)
      .join(" — ");
    return { id: d.id, etiket: dosyaEtiketiYaz(d), konu: d.konu, birimAdi: d.birimAdi, ayrinti, grupId: d.uyusmazlikGrubuId, grupAdi: d.uyusmazlikGrubu?.ad ?? null };
  });
}

// Ekonomiye dahil / ekonomi disi secimi icin: muvekkilin TUM dosyalari (+ kayit sayilari).
export async function muvekkilTumDosyalariSecim(musteriId: string) {
  const dosyalar = await prisma.davaDosyasi.findMany({
    where: { muvekkiller: { some: { musteriId } } },
    select: {
      ...dosyaSecimi.select,
      konu: true,
      birimAdi: true,
      ekonomiDisi: true,
      _count: { select: { cariHareketleri: true, masraflar: true } },
    },
    orderBy: { olusturmaTarihi: "asc" },
  });
  return dosyalar.map((x) => ({
    id: x.id,
    etiket: dosyaEtiketiYaz(x),
    konu: x.konu,
    birimAdi: x.birimAdi,
    ekonomiDisi: x.ekonomiDisi,
    kayitSayisi: x._count.cariHareketleri + x._count.masraflar,
  }));
}

export async function secenekListesiTumDegerlerle(anahtar: string) {
  const liste = await prisma.secenekListesi.findUnique({
    where: { anahtar },
    include: { degerler: { orderBy: { siraNo: "asc" } } },
  });
  if (!liste) return null;
  return {
    id: liste.id,
    ad: liste.ad,
    degerler: liste.degerler.map((d) => ({
      id: d.id,
      kod: d.kod,
      etiket: d.etiket,
      aktifMi: d.aktifMi,
      maktuTutar: d.maktuTutar !== null ? Number(d.maktuTutar) : null,
    })),
  };
}

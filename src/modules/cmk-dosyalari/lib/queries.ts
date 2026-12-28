import { varyantlarla } from "@/core/arama";
import { unstable_cache } from "next/cache";
import { prisma } from "@/core/db/prisma";
import type { Prisma } from "@prisma/client";
import { CMK_KAPALI_DURUM_KODU } from "@/modules/cmk-dosyalari/lib/sabitler";

// CMK dosyalari artik diger yargi dosyalariyla AYNI tabloda (DavaDosyasi, tur kodu "cmk_dosyasi");
// CMK'ya ozgu bilgiler 1:1 ek tabloda (CMKDosyaEki). Bu dosyadaki sorgular eski ekranlarin bekledigi
// duz sekli (adSoyad, suc, birim...) uretir, boylece liste/form ayni kalir.
export const CMK_TUR_KODU = "cmk_dosyasi";
const cmkOlanlar: Prisma.DavaDosyasiWhereInput = { tur: { is: { kod: CMK_TUR_KODU } } };

const cmkInclude = {
  cmkEki: true,
  durum: { select: { id: true, kod: true, etiket: true } },
  durumKodu: { select: { id: true, kod: true, etiket: true } },
  muvekkiller: { orderBy: { olusturmaTarihi: "asc" as const }, include: { musteri: { select: { id: true, adSoyadUnvan: true, telefon: true } } } },
  // UYAP vekil kaydi (dosya kartindaki Vekil paneli onay kutulari) - listedeki "Vekil" sutunu icin.
  uyapVekilleri: { select: { kullanici: { select: { adSoyad: true } }, calisilanAvukat: { select: { adSoyad: true } } } },
} satisfies Prisma.DavaDosyasiInclude;

type CmkKayit = Prisma.DavaDosyasiGetPayload<{ include: typeof cmkInclude }>;

export function cmkDuzles(d: CmkKayit) {
  const e = d.cmkEki;
  const m = d.muvekkiller[0]?.musteri ?? null;
  return {
    id: d.id,
    musteriId: m?.id ?? null,
    musteri: m ? { id: m.id, adSoyadUnvan: m.adSoyadUnvan } : null,
    adSoyad: e?.muvekkilAdi ?? m?.adSoyadUnvan ?? "—",
    telefon: e?.telefon ?? m?.telefon ?? null,
    tckn: e?.tckn ?? null,
    smsGonderilebilirMi: e?.smsGonderilebilirMi ?? false,
    atamaTarihi: e?.atamaTarihi ?? null,
    cmkGorevlendirmeVarMi: e?.cmkGorevlendirmeVarMi ?? true,
    suc: d.konu,
    vekilAdlari: d.uyapVekilleri.flatMap((v) => { const ad = v.kullanici?.adSoyad ?? v.calisilanAvukat?.adSoyad; return ad ? [ad] : []; }),
    birim: d.birimAdi ?? "",
    dosyaNo: d.dosyaNo ?? "",
    durusmaTarihi: d.durusmaTarihi,
    // Durum Kodu (dis durum: Acik/Kapali) ve Asama (ic durum: durum cizgisi) - ortak dosya alanlari.
    durumKoduId: d.durum.id,
    durumKodu: d.durum.kod,
    durumKoduEtiketi: d.durum.etiket,
    asamaId: d.durumKodu?.id ?? null,
    asamaEtiketi: d.durumKodu?.etiket ?? null,
    hukum: e?.hukum ?? null,
    cezaMiktari: e?.cezaMiktari ?? null,
    sonrakiKontrolTarihi: d.sonrakiKontrolTarihi,
    notlar: e?.notlar ?? null,
    nufusNotu: e?.nufusNotu ?? null,
  };
}

// CMK dosyasi formundaki "mevcut musteriye bagla" secicisini doldurmak
// icin hafif liste - bkz. cmk-formu.tsx.
export async function musterileriCMKIcinListele() {
  return prisma.musteri.findMany({
    orderBy: { adSoyadUnvan: "asc" },
    select: { id: true, adSoyadUnvan: true },
  });
}

// Birim filtresini serbest metin yerine mevcut kayitlardaki degerlerden
// bir acilir listeye cevirir - yazim hatasini/tutarsizligi onler.
export async function cmkBirimleriListele() {
  const satirlar = await prisma.davaDosyasi.findMany({
    where: { ...cmkOlanlar, birimAdi: { not: null } },
    distinct: ["birimAdi"],
    select: { birimAdi: true },
    orderBy: { birimAdi: "asc" },
  });
  return satirlar.map((s) => s.birimAdi as string);
}

export type CMKDosyaFiltre = {
  arama?: string;
  durumKoduId?: string; // Durum Kodu (Acik/Kapali) secenek kimligi
  asamaId?: string; // Asama secenek kimligi
  birim?: string;
  durusmaTarihi?: string; // YYYY-MM-DD - o gune ait durusmalar
  sonrakiKontrolTarihiKadar?: string; // YYYY-MM-DD - bu tarihe kadar (gecikmisler dahil) kontrol gerekenler
};

// Bir "YYYY-MM-DD" gunune ait DateTime alani icin [00:00, 24:00) araligi -
// saat bilgisinden bagimsiz "o gun" eslesmesi.
function gunAraligi(gun: string): { gte: Date; lt: Date } {
  const baslangic = new Date(`${gun}T00:00:00`);
  const bitis = new Date(baslangic);
  bitis.setDate(bitis.getDate() + 1);
  return { gte: baslangic, lt: bitis };
}

export async function cmkDosyalariniListele(filtre: CMKDosyaFiltre = {}) {
  const where: Prisma.DavaDosyasiWhereInput = {
    ...cmkOlanlar,
    ...(filtre.arama
      ? {
          OR: [
            ...varyantlarla(filtre.arama, (v) => ({ cmkEki: { is: { muvekkilAdi: { contains: v, mode: "insensitive" as const } } } })),
            ...varyantlarla(filtre.arama, (v) => ({ muvekkiller: { some: { musteri: { adSoyadUnvan: { contains: v, mode: "insensitive" as const } } } } })),
            ...varyantlarla(filtre.arama, (v) => ({ dosyaNo: { contains: v, mode: "insensitive" as const } })),
            ...varyantlarla(filtre.arama, (v) => ({ birimAdi: { contains: v, mode: "insensitive" as const } })),
            ...varyantlarla(filtre.arama, (v) => ({ konu: { contains: v, mode: "insensitive" as const } })),
          ],
        }
      : {}),
    ...(filtre.durumKoduId ? { durumId: filtre.durumKoduId } : {}),
    ...(filtre.asamaId ? { durumKoduId: filtre.asamaId } : {}),
    ...(filtre.birim ? { birimAdi: filtre.birim } : {}),
    ...(filtre.durusmaTarihi ? { durusmaTarihi: gunAraligi(filtre.durusmaTarihi) } : {}),
    ...(filtre.sonrakiKontrolTarihiKadar
      ? { sonrakiKontrolTarihi: { lte: gunAraligi(filtre.sonrakiKontrolTarihiKadar).lt } }
      : {}),
  };

  const kayitlar = await prisma.davaDosyasi.findMany({ where, include: cmkInclude, orderBy: { olusturmaTarihi: "desc" } });
  // Kapanan dosyalar listenin sonuna iner (kendi aralarinda sira korunur).
  return kayitlar.map(cmkDuzles).sort((a, b) => Number(a.durumKodu === CMK_KAPALI_DURUM_KODU) - Number(b.durumKodu === CMK_KAPALI_DURUM_KODU));
}

export async function cmkDosyasiGetir(id: string) {
  const d = await prisma.davaDosyasi.findFirst({ where: { id, ...cmkOlanlar }, include: cmkInclude });
  return d ? cmkDuzles(d) : null;
}

// Ana ekranin ust seridinde "yaklasan durusma"/"gecikmis kontrol" sayilarini
// gosterir - bkz. cmk-ozet-seridi.tsx. Uygulanan filtrelerden BAGIMSIZ,
// her zaman TUM kayitlar uzerinden hesaplanir (kullanici hangi filtreyi
// secerse secsin bu sayilar sabit/guvenilir kalir). Kokpit layout'u
// (cookies() kullandigi icin) her navigasyonda yeniden calistigindan bu
// sayilar 5 dakikada bir yenilenecek sekilde cache'lenir - CMK kaydi
// eklenince/guncellenince zaten actions.ts revalidatePath("/kokpit/
// cmk-dosyalari") cagiriyor, bu cache'i de gecersiz kilar; 5 dakikalik
// pencere ise hicbir yazma olmadan sadece zaman ilerledigi icin (ör. bir
// durusma "yaklasan"dan "gecmis"e gectiginde) sayilarin gunun ilerleyen
// saatlerinde de tazelenmesini saglar.
export const cmkOzetSayilariniHesapla = unstable_cache(
  async () => {
    const simdi = new Date();
    const yediGunSonra = new Date(simdi);
    yediGunSonra.setDate(yediGunSonra.getDate() + 7);

    const [yaklasanDurusma, gecikmisKontrol] = await Promise.all([
      prisma.davaDosyasi.count({
        where: { ...cmkOlanlar, durusmaTarihi: { gte: simdi, lte: yediGunSonra } },
      }),
      prisma.davaDosyasi.count({
        where: { ...cmkOlanlar, sonrakiKontrolTarihi: { lt: simdi } },
      }),
    ]);

    return { yaklasanDurusma, gecikmisKontrol };
  },
  ["cmk-ozet-sayilari"],
  { revalidate: 300 },
);

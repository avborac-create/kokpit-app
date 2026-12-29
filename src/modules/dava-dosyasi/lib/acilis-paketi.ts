import { prisma } from "@/core/db/prisma";
import { yuvarla, type AcilisSatiri } from "./acilis-paketi-ortak";

export async function aktifParti(dosyaId: string) {
  const p = await prisma.acilisPartisi.findFirst({ where: { dosyaId, durum: "AKTIF" } });
  return p ? { ...p, satirlar: p.satirlar as unknown as AcilisSatiri[] } : null;
}

// Regülasyonu duran (cari satırları silinmemiş) masraf, düzeltilmeden/silinmeden önce regülasyon geri alınmalıdır;
// yoksa müvekkil lehine yazılan düzeltme karşılıksız kalır.
export async function regulasyonluMasrafEngeli(masrafId: string) {
  const m = await prisma.dosyaMasrafi.findUnique({ where: { id: masrafId }, select: { dosyaId: true } });
  if (!m) return;
  const parti = await aktifParti(m.dosyaId);
  const reg = parti?.satirlar.find((s) => s.masrafId === masrafId)?.reg;
  if (!reg?.hareketIdleri.length) return;
  if (await prisma.cariHareketi.count({ where: { id: { in: reg.hareketIdleri } } })) {
    throw new Error("Bu masrafta Masraf Regülasyonu var. Önce Harcamalar sekmesindeki Açılış paketinden regülasyonu geri alın.");
  }
}

type Masraf = { id: string; tutar: unknown; tur: { kod: string } };

// Ekran verisi: aktif paket (canlı tutarlarla) ve henüz işlenmemişse hazır satırlar. Maktu tutarlar
// Seçenek Listeleri › Masraf Türü'nden gelir; boşsa 2026 tarifesindeki değerler (ekranda düzeltilebilir).
export async function acilisVerisi(dosyaId: string, masraflar: Masraf[], karsiTaraflar: string[]) {
  const [parti, sonGeriAlinan, turler] = await Promise.all([
    aktifParti(dosyaId),
    prisma.acilisPartisi.findFirst({ where: { dosyaId, durum: "GERI_ALINDI" }, orderBy: { olusturmaTarihi: "desc" } }),
    prisma.secenekDegeri.findMany({ where: { liste: { anahtar: "masraf_turu" } }, select: { kod: true, maktuTutar: true } }),
  ]);
  const bugun = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Istanbul" });

  if (parti) {
    const idler = parti.satirlar.flatMap((s) => s.reg?.hareketIdleri ?? []);
    const duran = new Set((idler.length ? await prisma.cariHareketi.findMany({ where: { id: { in: idler } }, select: { id: true } }) : []).map((h) => h.id));
    const satirlar = parti.satirlar.map((s) => {
      const m = masraflar.find((x) => x.id === s.masrafId);
      return { ...s, guncelTutar: m ? Number(m.tutar) : null, regGecerli: !!s.reg && (!s.reg.hareketIdleri.length || s.reg.hareketIdleri.some((i) => duran.has(i))) };
    });
    return { parti: { satirlar, izler: parti.izler }, sablon: [], takipMiktari: parti.takipMiktari === null ? null : Number(parti.takipMiktari), bugun };
  }

  const maktu = (kod: string, yedek: number) => Number(turler.find((t) => t.kod === kod)?.maktuTutar ?? yedek);
  // Az önce geri alınan paket varsa onun satırlarıyla başlanır (yeniden yazmak gerekmesin).
  const eski = sonGeriAlinan?.satirlar as unknown as AcilisSatiri[] | undefined;
  const takipMiktari = sonGeriAlinan?.takipMiktari ? Number(sonGeriAlinan.takipMiktari) : null;
  const borclular = karsiTaraflar.length ? karsiTaraflar : [null];
  const hazir = eski
    ? eski.map(({ ad, turKod, tutar, uyap, posta, borclu }) => ({ ad, turKod, tutar, uyap, posta, borclu }))
    : [
        { ad: "Başvurma harcı", turKod: "basvuru_harci", tutar: maktu("basvuru_harci", 732) },
        { ad: "Vekalet suret harcı", turKod: "vekaletname_harci", tutar: maktu("vekaletname_harci", 104) },
        { ad: "Baro pulu", turKod: "baro_pulu", tutar: maktu("baro_pulu", 164) },
        { ad: "Peşin harç", turKod: "pesin_harc", tutar: takipMiktari ? yuvarla(takipMiktari * 0.005) : 0 },
      ]
        .map((k) => ({ ...k, uyap: null, posta: false, borclu: null as string | null }))
        .concat(borclular.map((b) => ({ ad: b ? `Posta · ${b}` : "Posta", turKod: "pul", tutar: maktu("pul", 300), uyap: null, posta: true, borclu: b })));

  // Dosyada aynı türden masraf zaten varsa satır çıkarılmış gelir (mükerrer yazılmasın).
  const sablon = hazir.map((k) => {
    const girili = masraflar.filter((m) => m.tur.kod === k.turKod).length;
    return girili && k.turKod !== "diger" && !(k.posta && girili < borclular.length)
      ? { ...k, cikarildi: true, uyari: "Dosyada bu türde masraf zaten girili; yine de eklemek için Geri al deyin." }
      : k;
  });
  return { parti: null, sablon, takipMiktari, bugun };
}

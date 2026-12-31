import { prisma } from "@/core/db/prisma";
import { kayitNoGoster } from "@/modules/dava-dosyasi/lib/kokpit-no";
import { gunEkle, istanbulBugun, type Hazirlik, type Satir } from "./ortak";

const ZONE = "Europe/Istanbul";
const gunF = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const saatF = new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", minute: "2-digit", hour12: false });
const saatYaz = (d: Date) => (saatF.format(d) === "00:00" ? null : saatF.format(d));
export const gunTarihi = (g: string) => new Date(`${g}T00:00:00Z`);

// [ilk, son] gun araligindaki durusmalar: dosya durusma gunleri, islenmis durusma sonuclari
// (ileri tarihe atilan dosyalarin gecmis gunu kaybolmasin) ve Buro Takvimi'ndeki "Duruşma" ogeleri.
export async function durusmaSatirlari(ilk: string, son: string): Promise<Satir[]> {
  const bas = new Date(`${ilk}T00:00:00+03:00`);
  const bitis = new Date(`${gunEkle(son, 1)}T00:00:00+03:00`);
  const [dosyaGunleri, sonuclar, takvim, hazirliklar] = await Promise.all([
    prisma.davaDosyasi.findMany({ where: { durusmaTarihi: { gte: bas, lt: bitis } }, select: { id: true, durusmaTarihi: true } }),
    prisma.durusmaArtcisi.findMany({ where: { durusmaTarihi: { gte: bas, lt: bitis } }, select: { davaDosyasiId: true, durusmaTarihi: true } }),
    prisma.takvimOgesi.findMany({ where: { tur: "DURUSMA", tarih: { gte: gunTarihi(ilk), lte: gunTarihi(son) } } }),
    prisma.durusmaHazirligi.findMany({ where: { gun: { gte: gunTarihi(ilk), lte: gunTarihi(son) } } }),
  ]);

  type Ham = { anahtar: string; gun: string; saat: string | null; dosyaId: string | null; takvimBaslik?: string; takvimSorumlu?: string | null };
  const ham = new Map<string, Ham>();
  const ekle = (h: Ham) => {
    const k = `${h.anahtar}|${h.gun}`;
    if (!ham.has(k)) ham.set(k, h);
  };
  for (const d of dosyaGunleri) {
    ekle({ anahtar: `d:${d.id}`, gun: gunF.format(d.durusmaTarihi!), saat: saatYaz(d.durusmaTarihi!), dosyaId: d.id });
  }
  for (const s of sonuclar) {
    ekle({ anahtar: `d:${s.davaDosyasiId}`, gun: gunF.format(s.durusmaTarihi), saat: saatYaz(s.durusmaTarihi), dosyaId: s.davaDosyasiId });
  }
  for (const t of takvim) {
    const dosyaId = t.davaDosyasiId ?? t.cmkDosyasiId;
    ekle({
      anahtar: dosyaId ? `d:${dosyaId}` : `t:${t.id}`,
      gun: t.tarih.toISOString().slice(0, 10),
      saat: t.saat,
      dosyaId,
      takvimBaslik: t.baslik,
      takvimSorumlu: t.sorumluId,
    });
  }
  // Gecmis gunlerde hazirligi girilmis durusma, dosyanin gunu sonradan degisse de listede kalir.
  const bugun = istanbulBugun();
  for (const h of hazirliklar) {
    const gun = h.gun.toISOString().slice(0, 10);
    if (gun < bugun && h.anahtar.startsWith("d:")) ekle({ anahtar: h.anahtar, gun, saat: null, dosyaId: h.anahtar.slice(2) });
  }

  const liste = [...ham.values()];
  const dosyaIdleri = [...new Set(liste.flatMap((h) => (h.dosyaId ? [h.dosyaId] : [])))];
  const anahtarlar = liste.map((h) => h.anahtar);
  const [dosyalar, izler, gorevler, kullanicilar] = await Promise.all([
    prisma.davaDosyasi.findMany({
      where: { id: { in: dosyaIdleri } },
      select: {
        id: true, kayitNo: true, dosyaNo: true, birimAdi: true, konu: true, sorumluAvukatId: true,
        muvekkiller: { select: { musteri: { select: { adSoyadUnvan: true } } } },
        karsiTaraflar: { select: { karsiTaraf: { select: { ad: true } } } },
        cmkEki: { select: { muvekkilAdi: true } },
      },
    }),
    prisma.durusmaHazirlikIzi.findMany({
      where: { anahtar: { in: anahtarlar }, gun: { gte: gunTarihi(ilk), lte: gunTarihi(son) }, geriAlindi: false },
      orderBy: { tarih: "desc" },
      select: { anahtar: true, gun: true, kullaniciId: true, tarih: true },
    }),
    prisma.is.findMany({ where: { kaynak: { startsWith: "durusma-listesi:" }, durum: { not: "TAMAMLANDI" } }, select: { kaynak: true } }),
    prisma.kullanici.findMany({ select: { id: true, adSoyad: true } }),
  ]);
  const dosyaHaritasi = new Map(dosyalar.map((d) => [d.id, d]));
  const hazirlikHaritasi = new Map(hazirliklar.map((h) => [`${h.anahtar}|${h.gun.toISOString().slice(0, 10)}`, h]));
  const acikGorev = new Set(gorevler.map((g) => g.kaynak));
  const adlar = new Map(kullanicilar.map((k) => [k.id, k.adSoyad]));

  const satirlar: Satir[] = liste.flatMap((h) => {
    const d = h.dosyaId ? dosyaHaritasi.get(h.dosyaId) : null;
    if (h.dosyaId && !d) return [];
    const k = `${h.anahtar}|${h.gun}`;
    const kayit = hazirlikHaritasi.get(k);
    const iz = izler.find((i) => i.anahtar === h.anahtar && i.gun.toISOString().slice(0, 10) === h.gun);
    const muvekkil = d ? [d.muvekkiller.map((m) => m.musteri.adSoyadUnvan).join(", ") || d.cmkEki?.muvekkilAdi].filter(Boolean).join("") : "";
    const karsi = d ? d.karsiTaraflar.map((x) => x.karsiTaraf.ad).filter(Boolean).join(", ") : "";
    const hazirlik: Hazirlik = {
      sorumluId: d ? d.sorumluAvukatId : (h.takvimSorumlu ?? null),
      katilim: (kayit?.katilim as Hazirlik["katilim"]) ?? null,
      katilanId: kayit?.katilanId ?? null,
      katilanDis: kayit?.katilanDis ?? null,
      sekil: (kayit?.sekil as Hazirlik["sekil"]) ?? null,
      dilekce: kayit?.dilekce ?? null,
      dilekceSunuldu: kayit?.dilekceSunuldu ?? false,
      notlar: kayit?.notlar ?? null,
    };
    return [{
      ...hazirlik,
      anahtar: h.anahtar,
      gun: h.gun,
      saat: h.saat,
      dosyaId: h.dosyaId,
      baslik: d ? [d.birimAdi, d.dosyaNo].filter(Boolean).join(" ") || kayitNoGoster(d.kayitNo) : (h.takvimBaslik ?? "Duruşma"),
      taraflar: d ? [muvekkil, karsi].filter(Boolean).join(" - ") || (d.konu ?? "") : "",
      geriAlinabilir: !!iz,
      sonDegistiren: iz ? `${adlar.get(iz.kullaniciId ?? "") ?? "?"} · ${new Intl.DateTimeFormat("tr-TR", { timeZone: ZONE, dateStyle: "short", timeStyle: "short" }).format(iz.tarih)}` : null,
      gorevAcik: acikGorev.has(`durusma-listesi:${h.anahtar}:${h.gun}`),
    }];
  });
  return satirlar.sort((a, b) => a.gun.localeCompare(b.gun) || (a.saat ?? "99").localeCompare(b.saat ?? "99") || a.baslik.localeCompare(b.baslik, "tr"));
}

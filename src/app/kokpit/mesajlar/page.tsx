import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { MesajPaneli, type Kisi, type Mesaj } from "./mesaj-paneli";

export const metadata = { title: "Mesajlar" };

const zaman = (d: Date) => d.toLocaleString("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" });

export default async function MesajlarSayfasi({ searchParams }: { searchParams: Promise<{ kisi?: string }> }) {
  const { kisi: seciliId } = await searchParams;
  const k = await mevcutKullanici();
  if (!k) return null;
  const benim = k.kullaniciId;

  // Gizlilik: yalniz benim taraf oldugum mesajlar okunur.
  const [kullanicilar, tumMesajlar] = await Promise.all([
    prisma.kullanici.findMany({ where: { aktifMi: true, id: { not: benim } }, select: { id: true, adSoyad: true }, orderBy: { adSoyad: "asc" } }),
    prisma.direktMesaj.findMany({ where: { OR: [{ gonderenId: benim }, { aliciId: benim }] }, orderBy: { tarih: "asc" }, take: 2000 }),
  ]);

  const gorevIdleri = [...new Set(tumMesajlar.map((m) => m.gorevId).filter((g): g is string => !!g))];
  const gorevler = gorevIdleri.length ? await prisma.is.findMany({ where: { id: { in: gorevIdleri } }, select: { id: true, durum: true } }) : [];
  const gorevDurumu = new Map(gorevler.map((g) => [g.id, g.durum]));

  const kisiler: Kisi[] = kullanicilar.map((u) => {
    const ortak = tumMesajlar.filter((m) => m.gonderenId === u.id || m.aliciId === u.id);
    const son = ortak.at(-1);
    return {
      id: u.id,
      ad: u.adSoyad,
      okunmamis: ortak.filter((m) => m.aliciId === benim && !m.okunduTarihi && !m.geriCekildi).length,
      sonZaman: son ? son.tarih.getTime() : 0,
      sonOzet: son ? (son.geriCekildi ? "Mesaj geri çekildi" : son.metin.slice(0, 40)) : "",
    };
  });
  kisiler.sort((a, b) => b.sonZaman - a.sonZaman || a.ad.localeCompare(b.ad, "tr"));

  const secili = kisiler.find((x) => x.id === seciliId) ?? null;
  const mesajlar: Mesaj[] = secili
    ? tumMesajlar
        .filter((m) => m.gonderenId === secili.id || m.aliciId === secili.id)
        .map((m) => ({
          id: m.id,
          benim: m.gonderenId === benim,
          // Geri cekilen mesajin metni karsi tarafa gonderilmez.
          metin: m.geriCekildi && m.gonderenId !== benim ? "" : m.metin,
          geriCekildi: !!m.geriCekildi,
          duzenlendi: !!m.duzenlendi,
          zaman: zaman(m.tarih),
          okundu: !!m.okunduTarihi,
          gorevId: m.gorevId,
          gorevTamam: m.gorevId ? gorevDurumu.get(m.gorevId) === "TAMAMLANDI" : false,
        }))
    : [];

  return <MesajPaneli kisiler={kisiler} secili={secili} mesajlar={mesajlar} />;
}

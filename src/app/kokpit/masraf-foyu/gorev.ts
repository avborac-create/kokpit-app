import { prisma } from "@/core/db/prisma";
import { pushGonder } from "@/core/bildirim/push";
import { donemAdi } from "./hesap";

// Sunulan foyun gorevleri: veri girisi (islemci), finans onayi (finans yetkilisi) ve kalem sorunu (foy sahibi).
// Durum degisince gorev kendiliginden kapanir ya da yeniden acilir; kaynak basina tek gorev tutulur.
export async function foyGorevleriniGuncelle(foyId: string) {
  try {
    const foy = await prisma.masrafFoyu.findUnique({ where: { id: foyId }, include: { satirlar: true } });
    if (!foy) return;
    const satirlar = foy.satirlar.filter((s) => !s.iptalZamani);
    const sunuldu = foy.durum === "TESLIM";
    const sorunlu = satirlar.filter((s) => s.finansSorunu);
    const finanscilar = await prisma.kullanici.findMany({ where: { aktifMi: true, finansYetkilisiMi: true }, select: { id: true }, orderBy: [{ rol: "desc" }, { adSoyad: "asc" }] });
    const ad = `${donemAdi(foy.donem, foy.etiket)} (${foy.kisiAdi})`;
    const isler = [
      { k: "giris", acik: sunuldu && satirlar.some((s) => !s.islendiZamani && !s.finansSorunu), kime: foy.islemciId, baslik: `Masraf föyü girilecek: ${ad}` },
      { k: "onay", acik: sunuldu && !foy.finansOnayZamani && sorunlu.length === 0, kime: finanscilar[0]?.id ?? null, baslik: `Masraf föyü onay bekliyor: ${ad}` },
      { k: "sorun", acik: sunuldu && sorunlu.length > 0, kime: foy.kisiId, baslik: `Masraf föyünde sorunlu kalem: ${ad}` },
    ];
    for (const i of isler) {
      const kaynak = `masraf-foyu:${foy.id}:${i.k}`;
      const mevcut = await prisma.is.findFirst({ where: { kaynak }, select: { id: true, durum: true, sorumluId: true } });
      const aciktir = !!mevcut && mevcut.durum !== "TAMAMLANDI";
      if (!i.acik) {
        if (aciktir) await prisma.is.update({ where: { id: mevcut.id }, data: { durum: "TAMAMLANDI", tamamlanmaTarihi: new Date(), guncellemeTarihi: new Date() } });
        continue;
      }
      if (aciktir && mevcut.sorumluId === i.kime) continue;
      const aciklama = `Föy: /kokpit/masraf-foyu/${foy.id}${i.k === "sorun" ? `\n${sorunlu.map((s) => `${s.aciklama}: ${s.finansSorunu}`).join("\n")}` : ""}`;
      const veri = { baslik: i.baslik, aciklama, sorumluId: i.kime, guncellemeTarihi: new Date() };
      const is = mevcut
        ? await prisma.is.update({ where: { id: mevcut.id }, data: { ...veri, durum: "BASLATILMADI", tamamlanmaTarihi: null } })
        : await prisma.is.create({ data: { ...veri, tur: "PARCA", kaynak, olusturanId: foy.kisiId } });
      if (i.kime) await pushGonder([i.kime], { baslik: i.baslik, metin: ad, url: `/kokpit/masraf-foyu/${foy.id}`, etiket: `is-${is.id}` }).catch(() => {});
    }
  } catch (e) {
    // Gorev yazilamasa da foy islemi gecerlidir.
    console.error("masraf föyü görevi", e);
  }
}

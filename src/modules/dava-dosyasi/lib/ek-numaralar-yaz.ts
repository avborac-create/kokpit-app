import type { prisma } from "@/core/db/prisma";
import type { EkNumaraGirdisi } from "./ek-numaralar";

// Formdan gelen ek numara listesini dosyaya yazar (create ve update ortak).
// - Listede olmayan kayitli satir SILINMEZ; kaldirmaTarihi/kaldiranAd ile gizlenir.
// - "asil" isaretli satir ile asil numara (dosyaNo + birimAdi) yer degistirir;
//   eski asil numara o satira duser, hicbir numara kaybolmaz.
export async function ekNumaralariniYaz(
  tx: Pick<typeof prisma, "dosyaNumarasi" | "davaDosyasi">,
  dosyaId: string,
  liste: EkNumaraGirdisi[],
  kullaniciAd: string | null,
): Promise<void> {
  const mevcut = await tx.dosyaNumarasi.findMany({ where: { dosyaId, kaldirmaTarihi: null } });
  const simdi = new Date();
  const gelenIdler = new Set(liste.map((x) => x.id).filter(Boolean) as string[]);

  for (const eski of mevcut) {
    if (!gelenIdler.has(eski.id)) {
      await tx.dosyaNumarasi.update({ where: { id: eski.id }, data: { kaldirmaTarihi: simdi, kaldiranAd: kullaniciAd } });
    }
  }

  const dosya = await tx.davaDosyasi.findUniqueOrThrow({ where: { id: dosyaId }, select: { dosyaNo: true, birimAdi: true } });
  let asilNo = dosya.dosyaNo;
  let asilBirim = dosya.birimAdi;
  const satirlar = liste.map((x) => ({ ...x }));
  const asilSatir = satirlar.find((x) => x.asil);
  if (asilSatir) {
    const yeniAsilNo = asilSatir.dosyaNo;
    const yeniAsilBirim = asilSatir.birimAdi;
    asilSatir.dosyaNo = asilNo ?? "";
    asilSatir.birimAdi = asilBirim;
    asilNo = yeniAsilNo;
    asilBirim = yeniAsilBirim;
    await tx.davaDosyasi.update({ where: { id: dosyaId }, data: { dosyaNo: asilNo, birimAdi: asilBirim } });
    // Eski asil numara bos idiyse satir bos kalmasin.
    if (!asilSatir.dosyaNo) satirlar.splice(satirlar.indexOf(asilSatir), 1);
  }

  for (const [sira, x] of satirlar.entries()) {
    const veri = { birimAdi: x.birimAdi, dosyaNo: x.dosyaNo, sira };
    if (x.id && mevcut.some((m) => m.id === x.id)) {
      await tx.dosyaNumarasi.update({ where: { id: x.id }, data: veri });
    } else {
      await tx.dosyaNumarasi.create({ data: { ...veri, dosyaId, ekleyenAd: kullaniciAd } });
    }
  }
}

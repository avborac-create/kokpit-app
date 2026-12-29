import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { SecenekDuzenleyici } from "@/modules/dava-dosyasi/components/secenek-duzenleyici";

// Harcama formundaki "Ana Tip / Alt Tip" listesini yerinde düzenleme paneli (yalnız yönetici; sunucu da denetler).
// Aynı liste (masraf_turu) iki kademelidir: üstü olmayan değer = Ana Tip, üstü olan = Alt Tip.
export async function masrafTuruDuzenleyici() {
  const k = await mevcutKullanici();
  if (!k || !silebilirMi(k.rol)) return undefined;
  const liste = await prisma.secenekListesi.findUnique({
    where: { anahtar: "masraf_turu" },
    include: { degerler: { where: { aktifMi: true }, orderBy: { siraNo: "asc" } } },
  });
  if (!liste) return undefined;
  const ana = liste.degerler.filter((d) => !d.ustId);
  const alt = liste.degerler.filter((d) => d.ustId);
  // Ana tipler önce, her birinin altında alt tipleri gelir.
  const sirali = ana.flatMap((a) => [a, ...alt.filter((x) => x.ustId === a.id)]);
  return (
    <SecenekDuzenleyici
      listeAnahtari="masraf_turu"
      secenekler={sirali.map((d) => ({ id: d.id, etiket: d.etiket, ustId: d.ustId }))}
      dallar={ana.map((d) => ({ id: d.id, etiket: d.etiket }))}
      baslik="Harcama tiplerini düzenle"
      ustEtiketi="Ana tip"
      ustYok="Ana tip (en üst)"
    />
  );
}

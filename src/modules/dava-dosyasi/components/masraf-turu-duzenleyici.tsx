import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { SecenekDuzenleyiciPenceresi } from "@/core/secenek/secenek-duzenleyici-penceresi";

// Harcama formundaki "Tür" listesini yerinde düzenleme düğmesi (yalnız yönetici; sunucu da denetler).
export async function masrafTuruDuzenleyici() {
  const k = await mevcutKullanici();
  if (!k || !silebilirMi(k.rol)) return undefined;
  const liste = await prisma.secenekListesi.findUnique({ where: { anahtar: "masraf_turu" }, include: { degerler: { orderBy: { siraNo: "asc" } } } });
  if (!liste) return undefined;
  return (
    <SecenekDuzenleyiciPenceresi
      listeId={liste.id}
      baslik="Harcama Türü"
      degerler={liste.degerler.map((d) => ({ ...d, maktuTutar: d.maktuTutar === null ? null : Number(d.maktuTutar) }))}
    />
  );
}

import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { secenekleriGetir } from "@/core/secenek/secenek-service";
import { secenekListesiTumDegerlerle } from "@/modules/dava-dosyasi/lib/cari-sistem";
import { CMK_DURUM_LISTESI, type CmkDurumSecenegi } from "@/modules/cmk-dosyalari/lib/sabitler";

// Acilir menu secenekleri: yalniz AKTIF durumlar. Bir dosyanin mevcut durumu sonradan pasife alinmissa
// (kayit bozulmasin diye) o dosya icin menude yine gorunur.
export async function cmkDurumSecenekleri(ekKodlar: string[] = []): Promise<CmkDurumSecenegi[]> {
  const aktifler = await secenekleriGetir(CMK_DURUM_LISTESI);
  const secenekler: CmkDurumSecenegi[] = aktifler.map((d) => ({ deger: d.kod, etiket: d.etiket }));
  const eksikler = ekKodlar.filter((k) => !secenekler.some((s) => s.deger === k));
  if (eksikler.length === 0) return secenekler;
  const tumu = await secenekListesiTumDegerlerle(CMK_DURUM_LISTESI);
  for (const kod of eksikler) {
    const d = tumu?.degerler.find((x) => x.kod === kod);
    if (d) secenekler.push({ deger: d.kod, etiket: `${d.etiket} (pasif)` });
  }
  return secenekler;
}

// "✎ Listeyi düzenle" penceresi yalniz yoneticilere (sunucu tarafi admin-actions yetkiyi ayrica dogrular).
export async function cmkDurumListesiniDuzenlemeIcin() {
  const kullanici = await mevcutKullanici();
  if (!kullanici || !silebilirMi(kullanici.rol)) return null;
  return secenekListesiTumDegerlerle(CMK_DURUM_LISTESI);
}

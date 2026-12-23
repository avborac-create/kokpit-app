import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { silebilirMi } from "@/core/auth/yetki";
import { secenekleriGetir } from "@/core/secenek/secenek-service";
import { secenekListesiTumDegerlerle } from "@/modules/dava-dosyasi/lib/cari-sistem";
import { CMK_ASAMA_LISTESI, CMK_DURUM_KODU_LISTESI, type CmkDurumSecenegi } from "@/modules/cmk-dosyalari/lib/sabitler";

type Liste = typeof CMK_DURUM_KODU_LISTESI | typeof CMK_ASAMA_LISTESI;

// Acilir menu secenekleri (deger = secenek kimligi): yalniz AKTIF olanlar. Bir dosyanin mevcut degeri
// sonradan pasife alinmissa (kayit bozulmasin diye) o dosya icin menude "(pasif)" olarak yine gorunur.
export async function durumSecenekleri(liste: Liste, mevcutIdler: (string | null | undefined)[] = []): Promise<CmkDurumSecenegi[]> {
  const aktifler = await secenekleriGetir(liste);
  const secenekler: CmkDurumSecenegi[] = aktifler
    .filter((d) => liste !== CMK_ASAMA_LISTESI || !d.kod.startsWith("yeni_esas"))
    .map((d) => ({ deger: d.id, etiket: d.etiket }));
  const eksikler = [...new Set(mevcutIdler.filter((i): i is string => !!i && !secenekler.some((s) => s.deger === i)))];
  if (eksikler.length === 0) return secenekler;
  const tumu = await secenekListesiTumDegerlerle(liste);
  for (const id of eksikler) {
    const d = tumu?.degerler.find((x) => x.id === id);
    if (d) secenekler.push({ deger: d.id, etiket: `${d.etiket} (pasif)` });
  }
  return secenekler;
}

// "✎ Listeyi düzenle" penceresi yalniz yoneticilere (sunucu tarafi admin-actions yetkiyi ayrica dogrular).
export async function durumListesiniDuzenlemeIcin(liste: Liste) {
  const kullanici = await mevcutKullanici();
  if (!kullanici || !silebilirMi(kullanici.rol)) return null;
  return secenekListesiTumDegerlerle(liste);
}

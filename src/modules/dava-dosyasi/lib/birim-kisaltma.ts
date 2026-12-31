// Arayüzde kısaltma kullanılmaz (kullanıcı kararı, 31 Ara 2026): birim adı kayıtlı haliyle,
// tam olarak gösterilir. İşlev, çağıran yerler değişmesin diye korunur; yer kazancı
// boşluk ve sütun genişliğinden sağlanır, adı kesmeyerek.
export function birimAdiniKisalt(ad: string): string {
  return ad;
}

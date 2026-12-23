// Dosyalar tablosunun admin tarafindan siralanabilir/gizlenebilir sutun
// kumesi icin tek dogru kaynak - hem admin ekrani (etiketler) hem de
// tablonun kendisi (sirali/gorunur sutunlari okumak icin) burayi kullanir.
// "İşlemler" (Düzenle/Sil) bir veri sutunu degil, islevsel bir sutundur -
// bu kumeye dahil edilmez, tabloda her zaman en sonda sabit kalir.
export const DAVA_DOSYALARI_SUTUN_ETIKETLERI: Record<string, string> = {
  kayitNo: "Kokpit No",
  buroNo: "BN",
  tur: "Tür / Konu",
  birimAdi: "Birim",
  dosyaNo: "Dosya No",
  dosyaTipi: "Dosya Tipi",
  sifat: "Sıfat",
  muvekkiller: "Müvekkil",
  karsiTaraflar: "Karşı Taraf",
  davaKonusu: "Davanın konusu",
  sorumluAvukat: "Sorumlu Avukat",
  durum: "Durum Kodu",
  asama: "Aşama",
};

// Kisaltilmis etiketlerin imlec uzerine gelince gosterilen tam adi.
export const DAVA_DOSYALARI_SUTUN_ACIKLAMALARI: Record<string, string> = {
  buroNo: "OBJEKT BÜRO NO",
  sifat: "Müvekkilin dosyadaki sıfatı (sanık, müşteki, ilgili, alacaklı…) · hücreye tıklayıp değiştirin ya da yeni sıfat yazın",
  davaKonusu: "Suç tipi, mahkemeden istenen ya da dava konusu işlem · hücreye tıklayıp ekleyin ya da değiştirin",
  tur: "Tür (Dava › Hukuk, İcra…) · Konu (Çek, Bono…)",
  durum: "Dış durum: dosyayı takip ediyor muyuz, gündemimizde mi (Açık / Kapalı) · hücreye tıklayıp değiştirin",
  asama: "İç durum: yargılama nerede (Derdest, Karara Çıkmış, İstinafta…) · hücreye tıklayıp değiştirin",
};

export const DAVA_DOSYALARI_VARSAYILAN_SUTUN_SIRASI = Object.keys(DAVA_DOSYALARI_SUTUN_ETIKETLERI);

// Kokpit No, satırın dosya detayına giden tek linki - gizlenemez, sadece
// sırası değişebilir.
export const DAVA_DOSYALARI_GIZLENEMEZ_SUTUNLAR = ["kayitNo"];

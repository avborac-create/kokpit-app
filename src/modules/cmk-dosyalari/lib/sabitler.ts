// CMK dosya durumu artik kapali bir enum degil; Ayarlar > Secenek Listeleri'ndeki
// "cmk_dosya_durumu" listesidir (yonetici CMK ekranindan yerinde duzenler).
// Kayitlar durumun KODUNA baglidir (etiket degisse de kayit bozulmaz).
export const CMK_DURUM_LISTESI = "cmk_dosya_durumu";
export const CMK_VARSAYILAN_DURUM_KODU = "aktif";
// Yalniz bu durum dosyayi "kapali" sayar ve listede sona indirir.
export const CMK_KAPALI_DURUM_KODU = "kapandi";

// Durumun ortak dosya kartindaki "Dosya Durum Kodu" karsiligi. Listeye sonradan eklenen
// (burada olmayan) durumlar ortak durum kodunu DEGISTIRMEZ.
export const CMK_DURUM_KODU_ESLEMESI: Record<string, string | null> = {
  aktif: "derdest",
  durusmasi_bekleniyor: "derdest",
  derdest: "derdest",
  karar_verildi: "karara_cikmis",
  istinaf_basvurusu: "istinafta",
  temyiz: "yargitayda",
  kesinlesti: "kesinlesme_serhi",
  kapandi: null,
};

export type CmkDurumSecenegi = { deger: string; etiket: string };

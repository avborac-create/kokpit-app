// CMK dosyasinin iki ayri durumu (ortak dosya alanlari; Yargi dosyalariyla ayni listeler):
//  - Durum Kodu (dis durum): "dava_dosyasi_durumu" (Acik / Kapali): dosyayi takip ediyor muyuz?
//  - Asama (ic durum): "dosya_durum_kodu" (Hazirlaniyor, Derdest, Karara Cikmis, Istinafta ...):
//    dosyadaki durum cizgisiyle ayni liste; yargilama nerede?
// Eski tek "cmk_dosya_durumu" listesi ve CMKDosyaEki.cmkDurumId yalniz geri donus guvencesi icin saklanir.
export const CMK_DURUM_KODU_LISTESI = "dava_dosyasi_durumu";
export const CMK_ASAMA_LISTESI = "dosya_durum_kodu";
export const CMK_VARSAYILAN_DURUM_KODU = "acik";
export const CMK_KAPALI_DURUM_KODU = "kapali";
export const CMK_VARSAYILAN_ASAMA_KODU = "derdest";

export type CmkDurumSecenegi = { deger: string; etiket: string };

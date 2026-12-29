import type { BuroRolu, KullaniciRolu } from "@prisma/client";

// Kokpit'in sol menusunu besleyen tek kaynak. Yeni bir modul eklerken
// (dava dosyalari, personel takibi, vb.) once bu modulun kendi klasoru
// src/modules/<modul>/ ve src/app/kokpit/<modul>/ altinda olusturulur,
// sonra buraya tek bir satir eklenir. Mevcut modullere dokunulmaz.
export type ModulTanimi = {
  anahtar: string;
  ad: string;
  yol: string;
  aktif: boolean; // false ise menude "Yakında" rozetiyle gosterilir, tiklanamaz
  rolGorebilir?: KullaniciRolu[]; // uygulama rolu; belirtilmezse tum roller gorur
  // Buro rolune gore kisitlama (Avukat/Yonetici/Personel): belirtilmezse tum buro rolleri gorur.
  buroRolGorebilir?: BuroRolu[];
};

// NOT: Bu liste bilerek DUZ (flat) kalir - Ayarlar > Menü Düzeni ekrani
// hala bunu tek tek gizle/goster edilebilir bir liste olarak okur (bkz.
// ayarlar/menu/page.tsx). Sol menudeki BOLUMLERE ayirma/ic ice (Dosyalar >
// Hukuk/Ceza) yerlesim SADECE gorunum katmaninda (kenar-cubugu.tsx) sabit
// olarak kodlanir - "hangi sayfa hangi isimle var" (veri) ile "ekranda
// nasil gruplanip gosterildigi" (sunum) bilerek ayri tutulur.
//
// "finans" (eski ust-duzey "Finans / Muhasebe") ve "gelistirme-kutusu"
// BILEREK bu listede degil: ilki artik ayri bir menu ogesi olarak
// gosterilmiyor (Musteri Finans'in altina alindi, kendisi hala
// /kokpit/finans/... uzerinden musteri/dosya sayfalarindaki mevcut
// baglantilarla erisilebilir durumda), ikincisi normal kullanicinin sol
// menusunden tamamen kaldirilip Ayarlar sekmelerine (sadece YONETICI
// rolune) tasindi - bkz. ayarlar/ayarlar-sekmeleri.tsx.
// YENI MODUL EKLERKEN: menu simgesi ve rengi mevcut modullerinkinden FARKLI olmalidir
// (kenar-cubugu-ikonlari.tsx + kenar-cubugu.tsx). Kullanilan renkler: ana sayfa mavi, takvim turuncu,
// gorevler turkuaz, muvekkiller mor, yargi turuncu, CMK kirmizi, finans limon, oneriler pembe.
export const MODUL_KAYIT_DEFTERI: ModulTanimi[] = [
  { anahtar: "ana-sayfa", ad: "Ana Sayfa", yol: "/kokpit", aktif: true },
  { anahtar: "buro-takvimi", ad: "Büro Takvimi", yol: "/kokpit/takvim", aktif: true },
  { anahtar: "isler", ad: "Görevler", yol: "/kokpit/isler", aktif: true },
  { anahtar: "personel-izin", ad: "Personel İzin", yol: "/kokpit/personel-izin", aktif: true },
  { anahtar: "mesajlar", ad: "Mesajlar", yol: "/kokpit/mesajlar", aktif: true },
  { anahtar: "hizli-veri-girisi", ad: "Hızlı Veri Girişi", yol: "/kokpit/hizli-veri-girisi", aktif: true },
  { anahtar: "bekleyen-gorevler", ad: "Bekleyen Görevler", yol: "/kokpit/bekleyen-gorevler", aktif: false },
  { anahtar: "musteriler", ad: "Müvekkiller", yol: "/kokpit/musteriler", aktif: true },
  { anahtar: "dava-dosyalari", ad: "Yargı Dosyaları", yol: "/kokpit/dava-dosyalari", aktif: true },
  { anahtar: "cmk-dosyalari", ad: "CMK Dosyaları", yol: "/kokpit/cmk-dosyalari", aktif: true },
  // Finans: alt modüller (Kasa / Nakit Yönetimi, ileride Banka, Tahsilat Listesi, Büro Gider...) /kokpit/finans sayfasında.
  { anahtar: "finans", ad: "Finans", yol: "/kokpit/finans", aktif: true, rolGorebilir: ["YONETICI"] },
  // Avukat: Haciz Artcilari (rapor/masraf), Durusma Artcilari, Dilekce Yonetimi - /kokpit/avukat hub sayfasi.
  { anahtar: "avukat", ad: "Avukat", yol: "/kokpit/avukat", aktif: true, buroRolGorebilir: ["AVUKAT", "YONETICI"] },
  // "haciz-artcilari" menuden kaldirildi (deaktif); sayfa, veri ve /kokpit/haciz-artcilari
  // adresi yerinde. Geri getirmek icin su girisi ve kenar-cubugu.tsx'teki blogu geri ekleyin:
  // { anahtar: "haciz-artcilari", ad: "Haciz Artçıları", yol: "/kokpit/haciz-artcilari", aktif: true,
  //   rolGorebilir: ["YONETICI"] },
  // "muvekkil-finans" menuden kaldirildi (su an kullanilmiyor); sayfa ve veri yerinde,
  // /kokpit/muvekkil-finans adresi ve dosyalardaki baglanti calismaya devam eder.
  // Geri getirmek icin satiri ve kenar-cubugu.tsx'teki FINANS blogunu geri ekleyin.
  // Araclar: gunluk ise yarayan yardimci araclar (sol menude "Araçlar" basligi). Ilk madde: Receteler (kontrol listeleri).
  { anahtar: "receteler", ad: "Reçeteler", yol: "/kokpit/receteler", aktif: true },
  // Çizelgeler (29 Ara 2026 kullanıcı isteği): haftalık sorumlu çizelgeleri (ör. kum temizliği), yatay yazdırılır.
  { anahtar: "cizelgeler", ad: "Çizelgeler", yol: "/kokpit/cizelgeler", aktif: true },
  // SMM Hesapla (25 Ara 2026 kullanici istegi ve adi): serbest meslek makbuzu hesabi; kaydedilir, dosyaya ozgulenir.
  { anahtar: "smm-hesapla", ad: "SMM Hesapla", yol: "/kokpit/smm-hesapla", aktif: true },
  // Masraf Foyu Teslimi (24 Ara 2026 kullanici istegi ve adi): aylik harcama foyleri + Avans Defteri.
  { anahtar: "masraf-foyu", ad: "Masraf Föyü Teslimi", yol: "/kokpit/masraf-foyu", aktif: true },
  // Otopilot: UYAP Excel'inden otomatik dava / muvekkil / masraf girisi (23 Ara 2026 kullanici istegi ve adi).
  { anahtar: "otopilot", ad: "Otopilot", yol: "/kokpit/otopilot", aktif: true },
  // Infaz Hesaplama (25 Ara 2026 kullanici istegi): simdilik Av. Emrah Karatay'in yayinladigi dis araca baglanti; kendi hesaplayicimiz ayri is.
  { anahtar: "infaz-hesaplama", ad: "İnfaz Hesaplama", yol: "/kokpit/infaz-hesaplama", aktif: true },
  {
    anahtar: "oneriler",
    ad: "Öneriler",
    yol: "/kokpit/oneriler",
    aktif: true,
    rolGorebilir: ["YONETICI"],
  },
  { anahtar: "gelistirmeler", ad: "Geliştirmeler", yol: "/kokpit/gelistirmeler", aktif: true, rolGorebilir: ["YONETICI"] },
  {
    anahtar: "ayarlar",
    ad: "Ayarlar",
    yol: "/kokpit/ayarlar/secenekler",
    aktif: true,
    rolGorebilir: ["YONETICI"],
  },
];

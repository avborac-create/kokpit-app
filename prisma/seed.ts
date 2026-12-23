import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// Genisletilebilir secenek listeleri ve baslangic degerleri.
// Yeni bir deger eklemek icin bu diziye satir eklemek yeterli; sema degismez.
const SECENEK_LISTELERI: {
  anahtar: string;
  ad: string;
  degerler: { kod: string; etiket: string; aktifMi?: boolean; ustKod?: string }[];
}[] = [
  {
    anahtar: "musteri_tipi",
    ad: "Müşteri Tipi",
    degerler: [
      { kod: "gercek_kisi", etiket: "Gerçek Kişi" },
      { kod: "tuzel_kisi", etiket: "Tüzel Kişi" },
      { kod: "yabanci", etiket: "Yabancı" },
    ],
  },
  {
    anahtar: "musteri_durumu",
    ad: "Müşteri Durumu",
    degerler: [
      { kod: "aktif", etiket: "Aktif" },
      { kod: "pasif", etiket: "Pasif" },
      { kod: "potansiyel", etiket: "Potansiyel" },
    ],
  },
  {
    anahtar: "para_trafigi_tipi",
    ad: "Para Trafiği Tipi",
    degerler: [
      // Müvekkilden gelen paranın tasnifteki baskın türünü doğrudan ifade
      // eder (bkz. ARCHITECTURE.md). Tek bir cari koda gidiyorsa o tip
      // seçilir ve tasnif otomatik/tek kalemli yapılır; birden fazla cari
      // koda bölünüyorsa "Karma" seçilip tasnif alanları elle doldurulur.
      // (Etiketler bir kez, ayrı bir data-migration ile "Masraf Yaptık" vb.
      // şeklinde güncellendi - bkz. 20260914140000_para_kaydi_turleri
      // migration'ı; seed burada asla mevcut bir etikete dokunmaz.)
      { kod: "muvekkilden_para_geldi", etiket: "Müvekkilden Para Geldi" },
      { kod: "masraf", etiket: "Masraf Yaptık" },
      { kod: "bloke_para", etiket: "Bloke Para Yatırdık" },
      { kod: "bloke_para_iade", etiket: "Bloke Para Geri Geldi" },
      { kod: "akdi_vekalet", etiket: "Vekâlet Ücreti Ekledik" },
      { kod: "musteriye_odeme", etiket: "Müvekkile Para Gönderdik" },
      { kod: "avans_talebi", etiket: "Avans İstedik" },
      { kod: "aktarilacak_para", etiket: "Emanet Para" },
      { kod: "karma", etiket: "Karma" },
      // Eski degerler: gecmis kayitlarin bozulmamasi icin silinmiyor,
      // sadece yeni giriste secilemesin diye pasife alindi.
      { kod: "tahsilat", etiket: "Tahsilat (eski)", aktifMi: false },
      { kod: "borc", etiket: "Borç (eski)", aktifMi: false },
      { kod: "masraf_yansitma", etiket: "Masraf Yansıtma (eski)", aktifMi: false },
    ],
  },
  {
    anahtar: "para_kaydi_sahibi",
    ad: "Para Kaydı Sahibi",
    degerler: [
      { kod: "muvekkil", etiket: "Müvekkil" },
      { kod: "buro", etiket: "Büro" },
    ],
  },
  {
    anahtar: "para_kaydi_kullanim_amaci",
    ad: "Para Kaydı Kullanım Amacı",
    degerler: [
      // "Muvekkilden Para Geldi" kaydinin dagitim satirlarinda kullanilir
      // (bkz. ParaTrafigiDagitimi) - her satir bir cari koda eslenir:
      // gecmis_masraf/dosya_avansi -> masraf_hesabi, vekalet_ucreti_odeme
      // -> akdi_vekalet_hesabi (bkz. cariHesapOzetiHesapla).
      { kod: "gecmis_masraf", etiket: "Geçmiş Masrafları Kapatma" },
      { kod: "vekalet_ucreti_odeme", etiket: "Vekâlet Ücreti Ödeme" },
      { kod: "dosya_avansi", etiket: "Dosya Avansı" },
    ],
  },
  {
    anahtar: "masraf_durumu",
    ad: "Masraf Durumu",
    degerler: [
      { kod: "odendi", etiket: "Ödendi" },
      { kod: "iptal_edildi", etiket: "İptal Edildi" },
    ],
  },
  {
    anahtar: "avans_durumu",
    ad: "Avans Durumu",
    degerler: [
      { kod: "istendi", etiket: "İstendi" },
      { kod: "kismen_geldi", etiket: "Kısmen Geldi" },
      { kod: "geldi", etiket: "Geldi" },
    ],
  },
  {
    anahtar: "vekalet_ucreti_durumu",
    ad: "Vekâlet Ücreti Durumu",
    degerler: [
      { kod: "odenmedi", etiket: "Ödenmedi" },
      { kod: "kismen_odendi", etiket: "Kısmen Ödendi" },
      { kod: "odendi", etiket: "Ödendi" },
    ],
  },
  {
    anahtar: "bloke_para_durumu",
    ad: "Bloke Para Durumu",
    degerler: [
      { kod: "blokede", etiket: "Blokede" },
      { kod: "kismen_iade", etiket: "Kısmen İade" },
      { kod: "iade_edildi", etiket: "İade Edildi" },
      { kod: "masrafa_donustu", etiket: "Masrafa Dönüştü" },
    ],
  },
  {
    anahtar: "para_trafigi_durumu",
    ad: "Para Trafiği Durumu",
    degerler: [
      { kod: "beklemede", etiket: "Beklemede" },
      { kod: "tahsil_edildi", etiket: "Tahsil Edildi" },
      { kod: "iptal", etiket: "İptal" },
    ],
  },
  {
    anahtar: "kaynak",
    ad: "Kayıt Kaynağı",
    degerler: [
      { kod: "manuel", etiket: "Manuel" },
      { kod: "uyap_import", etiket: "UYAP Aktarım" },
      { kod: "objekt", etiket: "Objekt" },
    ],
  },
  {
    anahtar: "dava_dosyasi_durumu",
    ad: "Dava Dosyası Durumu",
    degerler: [
      { kod: "acik", etiket: "Açık" },
      { kod: "kapali", etiket: "Kapalı" },
      { kod: "arsiv", etiket: "Arşiv" },
    ],
  },
  {
    anahtar: "dosya_turu",
    ad: "Dosya Türü",
    degerler: [
      // Dava/icra oncesi asamalar - resmi bir dosya/takip acilmadan once
      // atilan adimlar (ör. sadece borcluyla pazarlik edildi, baska bir
      // sey yapilmadi).
      { kod: "ihtar_dosyasi", etiket: "İhtar Dosyası" },
      { kod: "arabuluculuk_dosyasi", etiket: "Arabuluculuk Dosyası" },
      { kod: "muzakere_dosyasi", etiket: "Müzakere Dosyası" },
      // Icra Dosyasi: Esas/Talimat ayrimi burada DEGIL, ayri bir
      // "icra_dosyasi_alt_turu" listesinde (DavaDosyasi.icraAltTuruId) -
      // bkz. ARCHITECTURE.md. (Eskiden "esas_icra_dosyasi"/"talimat_dosyasi"
      // diye iki ayri Dosya Turu vardi; 20260918120000 migration'i bunlari
      // tek "icra_dosyasi" turu + alt tur alanina birlestirdi.)
      { kod: "icra_dosyasi", etiket: "İcra Dosyası" },
      { kod: "ihtiyati_haciz_dosyasi", etiket: "İhtiyati Haciz Dosyası" },
      // Dava Dosyasi: Hukuk/Ceza/Idari ayrimi burada DEGIL, ayri bir
      // "yargi_kolu" listesinde (DavaDosyasi.yargiKoluId).
      { kod: "dava_dosyasi", etiket: "Dava Dosyası" },
      // CMK Dosyasi: diger yargi dosyalariyla ayni kart/sekmeler; yalniz CMK'ya ozgu
      // ek modul (nufus bilgileri, dosya ozeti, hukum/ceza) bu turde gorunur.
      { kod: "cmk_dosyasi", etiket: "CMK Dosyası" },
      // Eski degerler: gecmis kayitlarin bozulmamasi icin silinmiyor, yeni
      // giriste secilemesin diye pasife alindi (bkz. 20260918120000
      // migration'i - bu satirlar sadece dokumantasyon amacli, seed var
      // olan bir satirin etiketini/aktifMi'sini asla guncellemez).
      {
        kod: "talimat_dosyasi",
        etiket: "Talimat Dosyası (eski - artık İcra Dosyası + Talimat alt türü)",
        aktifMi: false,
      },
      {
        kod: "icra_ceza_davasi",
        etiket: "İcra Ceza Davası (eski - artık Dava Dosyası + Ceza yargı kolu)",
        aktifMi: false,
      },
    ],
  },
  {
    anahtar: "icra_dosyasi_alt_turu",
    ad: "İcra Dosyası Alt Türü",
    degerler: [
      { kod: "esas", etiket: "Esas İcra Dosyası" },
      { kod: "talimat", etiket: "Talimat Dosyası" },
    ],
  },
  {
    anahtar: "dosya_durum_kodu",
    ad: "Dosya Durum Kodu",
    degerler: [
      { kod: "hazirlaniyor", etiket: "Hazırlanıyor" },
      { kod: "derdest", etiket: "Derdest" },
      { kod: "karara_cikmis", etiket: "Karara Çıkmış" },
      { kod: "istinafta", etiket: "İstinaf'ta" },
      { kod: "yargitayda", etiket: "Yargıtay'da" },
      { kod: "yeni_esas_yargitay_bozmasi", etiket: "Yeni Esas (Yargıtay Bozması)" },
      { kod: "yeni_esas_istinaf_kaldirmasi", etiket: "Yeni Esas (İstinaf Kaldırması)" },
      { kod: "kesinlesme_serhi", etiket: "Kesinleşme Şerhi" },
      { kod: "yargilamanin_yenilenmesi", etiket: "Yargılamanın Yenilenmesi" },
      { kod: "diger", etiket: "Diğer Durum" },
    ],
  },
  {
    // Ihtar dosyalarinin akis cizgisi; adimlar dosya sayfasindan yerinde duzenlenir.
    anahtar: "ihtar_durum_kodu",
    ad: "İhtar Akışı",
    degerler: [
      { kod: "atandi", etiket: "Atandı" },
      { kod: "hazirlaniyor", etiket: "Hazırlanıyor" },
      { kod: "ptt_surecinde", etiket: "PTT Sürecinde" },
      { kod: "teblig_edildi", etiket: "Tebliğ Edildi" },
      { kod: "sure_doldu", etiket: "Yasal Süre Doldu" },
    ],
  },
  {
    anahtar: "yargi_kolu",
    ad: "Yargı Kolu",
    degerler: [
      { kod: "hukuk", etiket: "Hukuk" },
      { kod: "ceza", etiket: "Ceza" },
      { kod: "idari", etiket: "İdari" },
      { kod: "anayasa_mahkemesi", etiket: "Anayasa Mahkemesi" },
    ],
  },
  {
    // NOT: anahtar tarihsel nedenlerle "hukuki_iliski_turu" kaldi (mevcut
    // kayitlarin FK'si bozulmasin diye), ama admin ekraninda ve formda
    // artik "Uyuşmazlık Türü" olarak gosteriliyor - "ad" alani asagida
    // guncellendi, upsert bunu her deploy'da senkronize eder (degerlerin
    // etiketi ise DEGISTIRILMEZ, bkz. secenekListeleriniOlustur).
    anahtar: "hukuki_iliski_turu",
    ad: "Uyuşmazlık Türü",
    degerler: [
      // Dosya Turu'nden farkli bir boyut: "hangi ASAMADAYIZ" (ihtar/icra/
      // dava) degil, "hangi hukuki ARACA/iliskiye dayaniyor" sorusuna
      // cevap verir. Opsiyonel - her dosyaya uygulanmayabilir.
      { kod: "cek", etiket: "Çek" },
      { kod: "senet", etiket: "Senet" },
      { kod: "ttok", etiket: "TTOK" },
      { kod: "is_hukuku_uyusmazligi", etiket: "İş Hukuku Uyuşmazlığı" },
      { kod: "kidem_ihbar_fazla_mesai", etiket: "Kıdem, İhbar ve Fazla Mesai Alacağı", ustKod: "is_hukuku" },
      { kod: "iscilik_alacaklarinin_tahsili", etiket: "İşçilik Alacaklarının Tahsili", ustKod: "is_hukuku" },
      { kod: "bosanma", etiket: "Boşanma (Çekişmeli/Anlaşmalı)", ustKod: "aile_hukuku" },
      { kod: "fatura_alacagina_dayali_borc", etiket: "Fatura Alacağına Dayalı Borç", ustKod: "ticaret_hukuku" },
      { kod: "itirazin_iptali", etiket: "İcra Takibine İtirazın İptali", ustKod: "ticaret_hukuku" },
      { kod: "kira_alacagi_tahliye", etiket: "Kira Alacağı ve Tahliye", ustKod: "gayrimenkul_hukuku" },
      { kod: "sigortalilik_baslangic_suresi", etiket: "Sigortalılık Başlangıç Süresi", ustKod: "sgk_hukuku" },
      { kod: "senetten_dolayi_borcsuzluk", etiket: "Senetten Dolayı Borçsuzluk", ustKod: "borclar_hukuku" },
      { kod: "fatura_alacagi", etiket: "Fatura Alacağı", ustKod: "ticaret_hukuku" },
      { kod: "cezai_sart_kar_payi_alacagi", etiket: "Cezai Şart ve Kâr Payı Alacağı (Sözleşmeye Aykırılık)", ustKod: "borclar_hukuku" },
      { kod: "sozlesme_uyusmazligi", etiket: "Sözleşme Uyuşmazlığı" },
      { kod: "diger", etiket: "Diğer" },
    ],
  },
  {
    // Muvekkilin dosyadaki sifati: admin dosya formundan yerinde yeni deger ekleyebilir/duzenleyebilir.
    anahtar: "muvekkil_sifati",
    ad: "Müvekkil Sıfatı",
    degerler: [
      { kod: "alacakli", etiket: "Alacaklı" },
      { kod: "borclu", etiket: "Borçlu" },
      { kod: "davaci", etiket: "Davacı" },
      { kod: "davali", etiket: "Davalı" },
      { kod: "3_kisi", etiket: "3. kişi" },
      // Ceza davalarında yalnızca bu üç sıfat seçilir.
      { kod: "magdur", etiket: "Mağdur" },
      { kod: "musteki", etiket: "Müşteki" },
      { kod: "sanik", etiket: "Sanık" },
    ],
  },
  {
    // Para Trafigi'ne gelen odemenin sekli (admin yerinde yeni yontem ekleyebilir: Cek, Kredi Karti vb.).
    anahtar: "odeme_yontemi",
    ad: "Ödeme Yöntemi",
    degerler: [
      { kod: "nakit", etiket: "Nakit" },
      { kod: "banka", etiket: "Banka" },
    ],
  },
  {
    // Telefon rehberinde numara sahibinin sifati (admin yerinde duzenleyebilir / yenisini ekleyebilir).
    anahtar: "telefon_sifati",
    ad: "Telefon Sıfatı",
    degerler: [
      { kod: "firma_sahibi", etiket: "Firma sahibi" },
      { kod: "firma_ortagi", etiket: "Firma ortağı" },
      { kod: "yonetim_kurulu_uyesi", etiket: "Yönetim kurulu üyesi" },
      { kod: "genel_mudur", etiket: "Genel müdür" },
      { kod: "satis_muduru", etiket: "Satış müdürü" },
      { kod: "muhasebe", etiket: "Muhasebe" },
      { kod: "calisan_personel", etiket: "Çalışan personel" },
      { kod: "yetkili", etiket: "Yetkili" },
      { kod: "aile_yakini", etiket: "Aile yakını" },
    ],
  },
  {
    // Muvekkil anlasmasi: odeme sekli (admin yerinde duzenleyebilir / yenisini ekleyebilir)
    anahtar: "anlasma_odeme_sekli",
    ad: "Anlaşma Ödeme Şekli",
    degerler: [
      { kod: "pesin", etiket: "Peşin" },
      { kod: "taksitli", etiket: "Taksitli" },
      { kod: "basariya_bagli", etiket: "Başarıya bağlı" },
      { kod: "karma", etiket: "Karma (peşin + başarı primi)" },
    ],
  },
  {
    // Muvekkil anlasmasi: masraflari kim ustlenir
    anahtar: "anlasma_masraf_sorumlusu",
    ad: "Anlaşma Masraf Sorumlusu",
    degerler: [
      { kod: "muvekkil", etiket: "Müvekkil" },
      { kod: "buro", etiket: "Büro" },
      { kod: "karsi_taraftan", etiket: "Karşı taraftan tahsil edilecek" },
      { kod: "paylasimli", etiket: "Paylaşımlı" },
    ],
  },
  {
    anahtar: "dava_turu",
    ad: "Dava Türü",
    degerler: [
      // Sadelestirilmis Yeni Dosya formunun cekirdek alanlarindan biri -
      // somut dava sinifi (ör. "İşçilik Alacağı Davası"). Admin, Ayarlar >
      // Seçenek Listeleri'nden yeni degerler ekleyebilir.
      { kod: "eda", etiket: "Eda (İfa) Davası" },
      { kod: "tespit", etiket: "Tespit Davası" },
      { kod: "insa", etiket: "İnşa (Yenilik Doğurucu) Dava" },
      { kod: "belirsiz_alacak", etiket: "Belirsiz Alacak Davası" },
      { kod: "menfi_tespit", etiket: "Menfi Tespit Davası" },
      { kod: "iscilik_alacagi_davasi", etiket: "İşçilik Alacağı Davası", ustKod: "is_hukuku" },
      { kod: "icra_takibi", etiket: "İcra Takibi" },
      // Usul bakimindan tur: yargilamanin seklini ve uygulanacak usul
      // kurallarini belirler. Hukuk dalina bagli olanlar yalniz o dalda onerilir.
      { kod: "itirazin_iptali_davasi", etiket: "İtirazın İptali Davası", ustKod: "icra_iflas_hukuku" },
      { kod: "itirazin_kaldirilmasi", etiket: "İtirazın Kaldırılması (İİK m. 68)", ustKod: "icra_iflas_hukuku" },
      { kod: "istihkak_davasi", etiket: "İstihkak Davası", ustKod: "icra_iflas_hukuku" },
      { kod: "ise_iade_davasi", etiket: "İşe İade Davası", ustKod: "is_hukuku" },
      { kod: "alacak_davasi", etiket: "Alacak Davası", ustKod: "borclar_hukuku" },
      { kod: "bosanma_davasi", etiket: "Boşanma Davası", ustKod: "aile_hukuku" },
      { kod: "tahliye_davasi", etiket: "Tahliye Davası", ustKod: "gayrimenkul_hukuku" },
    ],
  },
  {
    // Ust deger listesi: dava turu ve dava konusu bu dala gore suzulur.
    anahtar: "hukuk_dali",
    ad: "Hukuk Dalı",
    degerler: [
      { kod: "is_hukuku", etiket: "İş Hukuku" },
      { kod: "borclar_hukuku", etiket: "Borçlar Hukuku" },
      { kod: "ticaret_hukuku", etiket: "Ticaret Hukuku" },
      { kod: "icra_iflas_hukuku", etiket: "İcra ve İflas Hukuku" },
      { kod: "aile_hukuku", etiket: "Aile Hukuku" },
      { kod: "gayrimenkul_hukuku", etiket: "Gayrimenkul / Eşya Hukuku" },
      { kod: "sgk_hukuku", etiket: "Sosyal Güvenlik Hukuku" },
      { kod: "tuketici_hukuku", etiket: "Tüketici Hukuku" },
      { kod: "idare_hukuku", etiket: "İdare Hukuku" },
    ],
  },
  {
    anahtar: "cari_kod",
    ad: "Cari Kod",
    degerler: [
      { kod: "bloke_paralar", etiket: "Bloke Paralar" },
      { kod: "masraf_hesabi", etiket: "Masraf Hesabı" },
      { kod: "akdi_vekalet_hesabi", etiket: "Akdi Vekalet Hesabı" },
      { kod: "ticari_hesap", etiket: "Ticari Hesap" },
      { kod: "emanet_hesabi", etiket: "Emanet Hesabı" },
      // Dosya ekonomisi semasindan (bkz. masraf_grubu): karsi vekalet ucreti
      // ve harc hesabi ayri cari hesaplardir.
      { kod: "karsi_vekalet", etiket: "Karşı Vekalet" },
      { kod: "harc_hesabi", etiket: "Harç Hesabı" },
    ],
  },
  {
    // Masrafin ZAMANA gore grubu (Dosya Ekonomisi semasi): asama gruptan
    // turer - Hazirlik/Dosya Acilis = Acilis Oncesi, Dosya Islem/Bloke Tip =
    // Derdest Donem, Tahsil Harci/Cezaevi Harci = Kapanis.
    anahtar: "masraf_grubu",
    ad: "Masraf Grubu",
    degerler: [
      { kod: "hazirlik", etiket: "Hazırlık Masrafları" },
      { kod: "dosya_acilis", etiket: "Dosya Açılış Masrafları" },
      { kod: "dosya_islem", etiket: "Dosya İşlem Masrafları" },
      { kod: "bloke_tip", etiket: "Bloke Tip Masraflar" },
      { kod: "tahsil_harci", etiket: "Tahsil Harcı" },
      { kod: "cezaevi_harci", etiket: "Cezaevi Harcı" },
    ],
  },
  {
    anahtar: "masraf_kalemi",
    ad: "Masraf Kalemi",
    degerler: [
      // Dosya Islem Masraflari
      { kod: "ilk_tebligat", etiket: "İlk Tebligat" },
      { kod: "bila_sebebiyle_tebligat", etiket: "Bila Sebebiyle Tebligat" },
      { kod: "haciz_89_1_banka", etiket: "89/1 Banka" },
      { kod: "haciz_89_1_diger_kurum", etiket: "89/1 Diğer Kurum" },
      { kod: "maas_haciz_muzekkeresi", etiket: "Maaş Haciz Müzekkeresi" },
      { kod: "fiili_haciz", etiket: "Fiili Haciz" },
      // Bloke Tip Masraflar (sonradan islem masrafina donusebilir)
      { kod: "pesin_yediemin_ucreti", etiket: "Peşin Yediemin Ücreti" },
      { kod: "satis_avansi", etiket: "Satış Avansı (Süre Kesmeye Yönelik)" },
      { kod: "yakalama_avansi", etiket: "Yakalama Avansı" },
    ],
  },
  {
    anahtar: "masraf_turu",
    ad: "Masraf Türü",
    degerler: [
      { kod: "basvuru_harci", etiket: "Başvuru Harcı" },
      { kod: "vekaletname_harci", etiket: "Vekaletname Harcı" },
      { kod: "baro_pulu", etiket: "Baro Pulu" },
      { kod: "pesin_harc", etiket: "Peşin Harç" },
      { kod: "pul", etiket: "Pul" },
      { kod: "dava_masrafi", etiket: "Dava Masrafı" },
      { kod: "haciz_avansi", etiket: "Haciz Avansı" },
      { kod: "tevkil_masrafi", etiket: "Tevkil Masrafı" },
      { kod: "diger", etiket: "Diğer" },
    ],
  },
  {
    anahtar: "gelistirme_talebi_durumu",
    ad: "Geliştirme Talebi Durumu",
    degerler: [
      { kod: "beklemede", etiket: "Beklemede" },
      { kod: "yapiliyor", etiket: "Yapılıyor" },
      { kod: "tamamlandi", etiket: "Tamamlandı" },
    ],
  },
  // Avukat Sapkasi (HukukiMudahale) - siniflandirma icin opsiyonel tur
  // listesi, kullanicinin kendi verdigi ornek liste birebir.
  {
    anahtar: "hukuki_mudahale_turu",
    ad: "Hukuki Müdahale Türü",
    degerler: [
      { kod: "dava_acilmasi", etiket: "Dava Açılması" },
      { kod: "cevap_dilekcesi", etiket: "Cevap Dilekçesi Hazırlanması" },
      { kod: "cevaba_cevap", etiket: "Cevaba Cevap Hazırlanması" },
      { kod: "bilirkisi_itirazi", etiket: "Bilirkişi Raporuna İtiraz" },
      { kod: "beyan_dilekcesi", etiket: "Beyan Dilekçesi Hazırlanması" },
      { kod: "delil_sunulmasi", etiket: "Delil Sunulması" },
      { kod: "durusmaya_hazirlik", etiket: "Duruşmaya Hazırlık" },
      { kod: "ara_karar_islemi", etiket: "Ara Karara Karşı İşlem Yapılması" },
      { kod: "istinaf_dilekcesi", etiket: "İstinaf Dilekçesi Hazırlanması" },
      { kod: "temyiz_dilekcesi", etiket: "Temyiz Dilekçesi Hazırlanması" },
      { kod: "hukuki_degerlendirme", etiket: "Hukuki Değerlendirme" },
      { kod: "kanun_yolu_stratejisi", etiket: "Kanun Yolu Stratejisinin Belirlenmesi" },
      { kod: "diger", etiket: "Diğer" },
    ],
  },
  {
    anahtar: "hukuki_mudahale_onceligi",
    ad: "Hukuki Müdahale Önceliği",
    degerler: [
      { kod: "dusuk", etiket: "Düşük" },
      { kod: "normal", etiket: "Normal" },
      { kod: "yuksek", etiket: "Yüksek" },
      { kod: "acil", etiket: "Acil" },
    ],
  },
  // Haciz Raporu (bkz. ARCHITECTURE.md) - eskiden Google Form'daki
  // "TAHSİLAT KANALI" sorusunun secenekleri; yeni bir banka eklenmesi
  // gerekirse Ayarlar > Seçenek Listeleri'nden buraya satır eklenir.
  {
    anahtar: "tahsilat_kanali",
    ad: "Tahsilat Kanalı",
    degerler: [
      { kod: "yok", etiket: "Yok" },
      { kod: "nakit", etiket: "Nakit" },
      { kod: "qnb", etiket: "QNB" },
      { kod: "vakifbank", etiket: "Vakıfbank" },
      { kod: "esasa_yatti", etiket: "Esasa Yattı" },
      { kod: "talimata_yatti", etiket: "Talimata Yattı" },
      { kod: "diger", etiket: "Diğer" },
    ],
  },
];

async function secenekListeleriniOlustur() {
  for (const liste of SECENEK_LISTELERI) {
    const olusturulanListe = await prisma.secenekListesi.upsert({
      where: { anahtar: liste.anahtar },
      update: { ad: liste.ad },
      create: { anahtar: liste.anahtar, ad: liste.ad },
    });

    for (const [index, deger] of liste.degerler.entries()) {
      // DIKKAT: "update" burada BILEREK bos birakildi. Bu script "npm run
      // build" ile HER deploy'da calisir (bkz. package.json); eger burada
      // etiket/siraNo/aktifMi guncellenseydi, Ayarlar > Secenek Listeleri
      // panelinden yapilan HER admin duzenlemesi bir sonraki deploy'da
      // sessizce sifirlanirdi. Bu yuzden seed sadece EKSIK olan degerleri
      // olusturur; var olan bir satirin gorunur alanlarina bir daha asla
      // dokunmaz - o noktadan sonra tek yetkili kaynak admin panelidir.
      // Var olan bir degeri kasitli olarak degistirmek gerekiyorsa (ornek:
      // "Aktarilacak Para (Emanet)" -> "Emanet Para" degisikligi) bunun
      // icin ayri, tek seferlik bir veri migrasyonu yazilir (bkz.
      // prisma/migrations/20260913170000_emanet_para_rename).
      await prisma.secenekDegeri.upsert({
        where: { listeId_kod: { listeId: olusturulanListe.id, kod: deger.kod } },
        update: {},
        create: {
          listeId: olusturulanListe.id,
          kod: deger.kod,
          etiket: deger.etiket,
          siraNo: index,
          aktifMi: deger.aktifMi ?? true,
        },
      });
    }
  }
  // Ust (Hukuk Dali) baglari: yalniz henuz bagli olmayan degerler icin kurulur.
  for (const liste of SECENEK_LISTELERI) {
    for (const deger of liste.degerler) {
      if (!deger.ustKod) continue;
      const ust = await prisma.secenekDegeri.findFirst({
        where: { kod: deger.ustKod, liste: { anahtar: "hukuk_dali" } },
      });
      if (!ust) continue;
      await prisma.secenekDegeri.updateMany({
        where: { kod: deger.kod, liste: { anahtar: liste.anahtar }, ustId: null },
        data: { ustId: ust.id },
      });
    }
  }
  console.log(`✓ ${SECENEK_LISTELERI.length} seçenek listesi hazırlandı.`);
}

async function baslangicKullanicisiniOlustur() {
  const eposta = process.env.SEED_ADMIN_EPOSTA ?? "admin@eceshukuk.com";
  const sifre = process.env.SEED_ADMIN_SIFRE ?? "Degistir123!";

  // Yalnizca veritabani tamamen bossa (ilk kurulum). Aksi halde bir yonetici
  // e-postasini degistirdiginde/hesabi sildiginde her deploy'da varsayilan
  // sifreyle yeni bir yonetici hesabi yeniden olusurdu.
  if ((await prisma.kullanici.count()) > 0) {
    console.log("✓ Kullanıcılar mevcut, başlangıç yöneticisi oluşturulmadı.");
    return;
  }

  const sifreHash = await bcrypt.hash(sifre, 12);
  await prisma.kullanici.create({
    data: {
      adSoyad: "Sistem Yöneticisi",
      eposta,
      sifreHash,
      rol: "YONETICI",
      buroRolu: "YONETICI",
    },
  });
  console.log(`✓ Yönetici kullanıcı oluşturuldu: ${eposta} / ${sifre}`);
  console.log("  ÖNEMLİ: İlk girişten sonra bu şifreyi değiştirin.");
}

// Claude'un sohbet sirasinda GELISTIRME_KUTUSU.md'ye ekledigi maddelerin
// otomatik olarak Kanban panosunda kart olarak belirmesi icin kullanilir.
// Her satirin sabit bir "anahtar"i vardir; bu sayede HER deploy'da tekrar
// calisan bu fonksiyon zaten var olan bir karta bir daha asla dokunmaz
// (kullanicinin panoda surukleyerek degistirdigi durum boylece hicbir
// zaman sifirlanmaz) - sadece eksik olan yeni maddeleri ekler. Yeni bir
// madde eklemek icin bu diziye satir eklemek yeterli.
const GELISTIRME_TALEPLERI: { anahtar: string; metin: string }[] = [
  {
    anahtar: "sutun-sirasi",
    metin:
      "Dosyalar tablosundaki sütunların admin tarafından manuel olarak yeniden sıralanabilmesi (dinamik sütun sırası).",
  },
  {
    anahtar: "dosya-listesi-duzenle-sil",
    metin:
      "Dosyalar listesinden/detayından kayıtları manuel düzenleme ve silme imkanı (not: Düzenle/Sil dosyanın kendi detay sayfasında zaten var, listeden erişim netleştirilmeli).",
  },
  {
    anahtar: "borc-tahsilatlari-tasnif-menusu",
    metin:
      "\"Borç Tahsilatları\" tasnif menüsü (Dosya Ekonomisi sekmesi altına): borçludan gelen bir tahsilatı resmi masraf/müvekkil payı/vekalet ücreti gibi kalemlere bölme, \"Bloke Paralar\" kalemini tek tuşla Adli Birim cari hesabına aktarma. Üç tasarım seçeneği hazırlandı, hangisinin uygulanacağı kararı bekleniyor.",
  },
  {
    anahtar: "tinaz-kaucuk-koz-gida-muvekkil-ekonomisi",
    metin:
      "Pilot müvekkil \"Tınaz Kauçuk\"un KOZ GIDA ve sonrasındaki TÜM dosyalarının ekonomisi ile Müvekkil Ekonomisi'nin halledilmesi.",
  },
  {
    anahtar: "yavuz-sirin-dosya-muvekkil-ekonomisi",
    metin:
      "Pilot müvekkil \"Yavuz Şirin\"in 4 dosyasının (8709, 8717, 8720, 8721) ekonomisi ile Müvekkil Ekonomisi'nin halledilmesi - ham veri kaynağı ve saha eşleştirmesi netleşti, veri girişi bekleniyor.",
  },
  {
    anahtar: "haciz-raporu-blobsuz-mail",
    metin:
      "Haciz Raporu modülünü Vercel Blob'suz (sunucuda kalıcı depolama olmadan) yeniden kurmak: yüklenen belgeler saklanmak yerine doğrudan info@eceshukuk.com'a mail olarak gönderilsin.",
  },
  {
    anahtar: "vercel-den-vps-tasima",
    metin:
      "Vercel'den arct.cloud üzerinde bir VPS'e taşınma: cold start/yavaşlık sorununu kalıcı çözer. Veritabanı ve dosya depolama aynı kalır, sadece uygulamanın çalıştığı yer değişir.",
  },
  {
    anahtar: "yargi-dosyalari-icra-dava-ayrimi",
    metin:
      "Dosyalar menüsü altına 'Yargı Dosyaları' başlığı eklenip bunun altının İcra Dosyaları ve Dava Dosyaları olarak ikiye ayrılması. Her dosyanın kendi kart görünümü olmalı; karta tıklanınca o dosyayla ilgili kayıtlar (işlemler, evraklar, para trafiği vb.) okunabilmeli.",
  },
  {
    anahtar: "mobil-tablo-satir-yuksekligi",
    metin:
      "Mobilde tablo satırları (Kokpit No/Dosya No/Tür/Birim vb.) çok uzun görünüyor - özellikle 'Tür' hücresindeki uzun etiketler satırı gereksiz büyütüyor. Satır yüksekliği en fazla 2 satır metin kadar olacak şekilde revize edilmeli (kırpma/kısaltma, daha kompakt mobil düzen ya da kart görünümü ele alınabilir).",
  },
  {
    anahtar: "dosya-silme-onay-akisi",
    metin:
      "Dosya silme iş akışı: (1) Silmek isteyen kişi yetkiliyse şifre girmesi istenir; değilse 2'ye geç. (2) Yöneticiye silme talebi gider. (3) Talep uygun görülürse 1'e dön (şifre sorulup silme tamamlanır).",
  },
  {
    anahtar: "dosya-silme-restore",
    metin:
      "Dosya silindiğinde geri getirme (restore) seçeneği mutlaka olmalı - silme işlemi kalıcı olmamalı, silinen dosyalar geri yüklenebilmeli.",
  },
  {
    anahtar: "kokpit-no-format-kn",
    metin:
      "Kokpit No formatı 'KP-0006' yerine 'KN-1' şeklinde olsun (baştaki sıfırlar kaldırılsın) ve KN-999'a, gerekirse daha da ileriye kadar gidebilsin.",
  },
  {
    anahtar: "uyusmazlik-turu-duzenle-manuel-gir",
    metin:
      "Yeni Dosya formundaki \"Uyuşmazlık Türü\" menüsü: (1) menünün içine Ayarlar > Seçenek Listeleri'ndeki listeyi düzenlemeye götüren \"Listeyi Düzenle\" butonu; (2) aranan tür listede yoksa \"MANUEL GİR\" seçeneği (seçilince yazı kutusu açılır). Daha hızlı alternatif (önerilen): yazarak ara, bulunamazsa \"…ekle\" ile değeri hem dosyaya hem listeye kalıcı ekle.",
  },
];

async function gelistirmeKutusunuSenkronizeEt() {
  const sahipEposta = process.env.SEED_ADMIN_EPOSTA ?? "admin@eceshukuk.com";
  const sahip = await prisma.kullanici.findUnique({ where: { eposta: sahipEposta } });
  const durumListesi = await prisma.secenekListesi.findUnique({
    where: { anahtar: "gelistirme_talebi_durumu" },
    include: { degerler: true },
  });
  const beklemedeId = durumListesi?.degerler.find((d) => d.kod === "beklemede")?.id;

  if (!sahip || !beklemedeId) {
    console.log("… Geliştirme Kutusu senkronizasyonu atlandı (kullanıcı/durum bulunamadı).");
    return;
  }

  let eklenen = 0;
  for (const talep of GELISTIRME_TALEPLERI) {
    const mevcut = await prisma.gelistirmeTalebi.findUnique({ where: { anahtar: talep.anahtar } });
    if (mevcut) continue;

    await prisma.gelistirmeTalebi.create({
      data: {
        anahtar: talep.anahtar,
        metin: talep.metin,
        durumId: beklemedeId,
        kullaniciId: sahip.id,
      },
    });
    eklenen += 1;
  }
  console.log(`✓ Geliştirme Kutusu: ${eklenen} yeni kart eklendi.`);
}

// GECMIS BIR HATANIN DUZELTMESI: "Yeni Karşı Taraf Ekle" / "Yeni Uyuşmazlık
// Grubu Ekle" alanlarina yazilan bir isim, ayni isimde bir kayit zaten var
// olsa bile HER ZAMAN yeni bir kayit olusturuyordu (bkz. actions.ts'teki
// duzeltme). Bu, mevcut veride yinelenen kayitlar birakti (orn. "Mata
// Kauçuk" iki ayri satir olarak). Asagidaki iki fonksiyon HER deploy'da
// calisip bu tur yinelenenleri sessizce birlestirir (en eski kayit kalir,
// baglantilar ona tasinir, digerleri silinir) - duzeltmeden sonra artik
// yinelenen kalmayacagi icin bir sonraki calismada hicbir sey yapmazlar,
// bu yuzden kalici olarak burada birakilmalari zararsizdir.
async function yinelenenKarsiTaraflariBirlestir() {
  const tumKarsiTaraflar = await prisma.karsiTaraf.findMany({ orderBy: { olusturmaTarihi: "asc" } });
  const gruplar = new Map<string, typeof tumKarsiTaraflar>();
  for (const kt of tumKarsiTaraflar) {
    const anahtar = `${kt.musteriId}::${kt.ad.trim().toLowerCase()}`;
    gruplar.set(anahtar, [...(gruplar.get(anahtar) ?? []), kt]);
  }

  let birlestirilen = 0;
  for (const liste of gruplar.values()) {
    if (liste.length < 2) continue;
    const [kanonik, ...yinelenenler] = liste;
    for (const yinelenen of yinelenenler) {
      const baglantilar = await prisma.dosyaKarsiTarafi.findMany({ where: { karsiTarafId: yinelenen.id } });
      for (const baglanti of baglantilar) {
        const zatenVar = await prisma.dosyaKarsiTarafi.findFirst({
          where: { dosyaId: baglanti.dosyaId, karsiTarafId: kanonik.id },
        });
        if (zatenVar) {
          await prisma.dosyaKarsiTarafi.delete({ where: { id: baglanti.id } });
        } else {
          await prisma.dosyaKarsiTarafi.update({
            where: { id: baglanti.id },
            data: { karsiTarafId: kanonik.id },
          });
        }
      }
      await prisma.karsiTaraf.delete({ where: { id: yinelenen.id } });
      birlestirilen += 1;
    }
  }
  if (birlestirilen > 0) {
    console.log(`✓ ${birlestirilen} yinelenen karşı taraf kaydı birleştirildi.`);
  }
}

async function yinelenenUyusmazlikGruplariniBirlestir() {
  const tumGruplar = await prisma.uyusmazlikGrubu.findMany({ orderBy: { olusturmaTarihi: "asc" } });
  const gruplar = new Map<string, typeof tumGruplar>();
  for (const g of tumGruplar) {
    const anahtar = `${g.musteriId}::${g.ad.trim().toLowerCase()}`;
    gruplar.set(anahtar, [...(gruplar.get(anahtar) ?? []), g]);
  }

  let birlestirilen = 0;
  for (const liste of gruplar.values()) {
    if (liste.length < 2) continue;
    const [kanonik, ...yinelenenler] = liste;
    for (const yinelenen of yinelenenler) {
      await prisma.davaDosyasi.updateMany({
        where: { uyusmazlikGrubuId: yinelenen.id },
        data: { uyusmazlikGrubuId: kanonik.id },
      });
      await prisma.musteriParaTrafigi.updateMany({
        where: { uyusmazlikGrubuId: yinelenen.id },
        data: { uyusmazlikGrubuId: kanonik.id },
      });
      await prisma.uyusmazlikGrubu.delete({ where: { id: yinelenen.id } });
      birlestirilen += 1;
    }
  }
  if (birlestirilen > 0) {
    console.log(`✓ ${birlestirilen} yinelenen uyuşmazlık grubu kaydı birleştirildi.`);
  }
}

// Sol menudeki modullerin varsayilan sirasi (bkz.
// src/core/modul-kayit-defteri.ts - anahtarlar oradakiyle birebir
// eslesmeli). Sadece ILK kez eksik olan bir modul icin baslangic siraNo'su
// belirlemek icin kullanilir; admin panodan (Ayarlar > Menü Düzeni)
// yaptigi surukle-birak/gizleme degisikligine bu liste bir daha asla
// dokunmaz.
const VARSAYILAN_MENU_SIRASI = [
  "ana-sayfa",
  "musteriler",
  "dava-dosyalari",
  "avukat-sapkasi",
  "karar-sonrasi-takip",
  "haciz-raporlari",
  "muvekkil-finans",
  "cmk-dosyalari",
  "oneriler",
  "ayarlar",
];

async function menuOgeleriniOlustur() {
  let eklenen = 0;
  for (const [index, anahtar] of VARSAYILAN_MENU_SIRASI.entries()) {
    const mevcut = await prisma.menuOgesi.findUnique({ where: { anahtar } });
    if (mevcut) continue;
    await prisma.menuOgesi.create({ data: { anahtar, siraNo: index } });
    eklenen += 1;
  }
  if (eklenen > 0) {
    console.log(`✓ Menü Düzeni: ${eklenen} yeni modül eklendi.`);
  }
}

// Dava Dosyasi formundaki, admin'in surukleyerek sirasini degistirebildigi
// alanlarin varsayilan sirasi (bkz. dava-dosyasi-formu.tsx). Muvekkil ve
// Karsi Taraf seciciler burada YOK - onlar sabit/kilitli, FormAlanDuzeni
// tablosuna hic girmiyor (bkz. ARCHITECTURE.md).
// DIKKAT: yeni bir alan eklerken SONA ekleyin, araya degil. formAlanDuzeniOlustur
// (asagida) sadece EKSIK olan alanlari, bu dizideki index'i siraNo olarak
// kullanarak olusturur - var olan bir kurulumda mevcut satirlarin siraNo'su
// hicbir zaman yeniden numaralandirilmaz. Araya eklenen bir anahtar, mevcut
// kurulumlarda halihazirda o index'i tasiyan bir satirla siraNo cakismasina
// yol acar (ör. "icraAltTuruId"/"yargiKoluId" ilk eklendiginde bu hataya
// dusulmustu). Sona eklemek her zaman guvenlidir; admin isterse Ayarlar >
// Form Duzeni'nden yeni alani suruklecek istedigi yere tasiyabilir.
const VARSAYILAN_DAVA_DOSYASI_ALAN_SIRASI = [
  "hukukiIliskiTuruId",
  "turId",
  "buroNo",
  "dosyaNo",
  "konu",
  "durumId",
  "birimAdi",
  "uyusmazlikGrubuId",
  "bagliOlduguDosyaId",
  "acilisTarihi",
  "kapanisTarihi",
  "sorumluAvukatId",
  "aciklama",
  "icraAltTuruId",
  "yargiKoluId",
  "davaTuruId",
  "talepSonucu",
  "durusmaTarihi",
];

// Müvekkil formundaki alanların varsayılan sırası (bkz. musteri-formu.tsx,
// Form Düzeni Faz 2). Aynı "sona ekle" kuralı burada da geçerlidir.
const VARSAYILAN_MUSTERI_ALAN_SIRASI = [
  "adSoyadUnvan",
  "tipId",
  "durumId",
  "telefon",
  "eposta",
  "adres",
  "sorumluAvukatId",
  "notlar",
];

async function formAlanDuzeniOlustur(formAnahtari: string, alanSirasi: string[]) {
  let eklenen = 0;
  for (const [index, alanAnahtari] of alanSirasi.entries()) {
    const mevcut = await prisma.formAlanDuzeni.findUnique({
      where: { formAnahtari_alanAnahtari: { formAnahtari, alanAnahtari } },
    });
    if (mevcut) continue;
    await prisma.formAlanDuzeni.create({
      data: { formAnahtari, alanAnahtari, siraNo: index },
    });
    eklenen += 1;
  }
  if (eklenen > 0) {
    console.log(`✓ Form Düzeni (${formAnahtari}): ${eklenen} yeni alan eklendi.`);
  }
}

// Dosyalar tablosundaki, admin'in surukleyerek sirasini/gorunurlugunu
// degistirebildigi sutunlarin varsayilan sirasi - etiketleri (tek dogru
// kaynak) src/core/tablo-duzeni/dava-dosyalari-sutunlari.ts icinde.
// "İşlemler" sutunu burada YOK - o bir veri sutunu degil, tabloda her
// zaman sabit en sonda durur, bu tabloya hic girmiyor.
const VARSAYILAN_DAVA_DOSYALARI_SUTUN_SIRASI = [
  "kayitNo",
  "buroNo",
  "dosyaNo",
  "tur",
  "birimAdi",
  "konu",
  "karsiTaraflar",
  "muvekkiller",
  "durum",
  "sorumluAvukat",
];

async function tabloSutunDuzeniOlustur() {
  let eklenen = 0;
  for (const [index, sutunAnahtari] of VARSAYILAN_DAVA_DOSYALARI_SUTUN_SIRASI.entries()) {
    const mevcut = await prisma.tabloSutunDuzeni.findUnique({
      where: { tabloAnahtari_sutunAnahtari: { tabloAnahtari: "dava-dosyalari", sutunAnahtari } },
    });
    if (mevcut) continue;
    await prisma.tabloSutunDuzeni.create({
      data: { tabloAnahtari: "dava-dosyalari", sutunAnahtari, siraNo: index },
    });
    eklenen += 1;
  }
  if (eklenen > 0) {
    console.log(`✓ Sütun Düzeni: ${eklenen} yeni sütun eklendi.`);
  }
}

// "Dosya Kumesi" zorunlu hale getirilmeden once, kumesiz kalmis TUM eski
// dosyalar icin otomatik birer TEKIL kume olusturur (dosyanin konusuyla
// adlandirilir, dosyanin ilk muvekkiline baglanir). Hicbir DavaDosyasi
// satiri silinmez/degistirilmez - sadece bos alan doldurulur. Idempotent:
// uyusmazlikGrubuId dolu bir dosyaya bir daha asla dokunmaz, ikinci
// calistirmada hicbir sey yapmaz.
async function kumesizDosyalariBackfillEt() {
  const kumesizler = await prisma.davaDosyasi.findMany({
    where: { uyusmazlikGrubuId: null },
    include: { muvekkiller: { orderBy: { olusturmaTarihi: "asc" }, take: 1 } },
  });

  let baglanan = 0;
  for (const dosya of kumesizler) {
    const ilkMuvekkilId = dosya.muvekkiller[0]?.musteriId;
    if (!ilkMuvekkilId) continue; // muvekkilsiz dosya olagan akista olusamaz, savunma amacli atla

    const kume = await prisma.uyusmazlikGrubu.create({
      data: { musteriId: ilkMuvekkilId, ad: dosya.konu },
    });
    await prisma.davaDosyasi.update({
      where: { id: dosya.id },
      data: { uyusmazlikGrubuId: kume.id },
    });
    baglanan += 1;
  }
  if (baglanan > 0) {
    console.log(`✓ Dosya Kümesi: ${baglanan} kümesiz dosya için otomatik tekil küme oluşturuldu.`);
  }
}

// Yukaridaki fonksiyondan SONRA calismali (her dosyanin artik kesin bir
// kumesi oldugu varsayimina dayanir). Kumesiz bir para kaydi, baglantili
// bir dosyasi varsa o dosyanin kumesine, hic dosyasi yoksa musteri altinda
// "Siniflandirilmamis Kayitlar" adinda (idempotent, tekrar aranip
// bulunan) bir kumeye baglanir.
async function kumesizParaKayitlariniBackfillEt() {
  const kumesizler = await prisma.musteriParaTrafigi.findMany({
    where: { uyusmazlikGrubuId: null },
    include: { dosyalar: { include: { dosya: true }, take: 1 } },
  });

  let baglanan = 0;
  for (const kayit of kumesizler) {
    let kumeId = kayit.dosyalar[0]?.dosya.uyusmazlikGrubuId ?? null;
    if (!kumeId) {
      const mevcutKume = await prisma.uyusmazlikGrubu.findFirst({
        where: { musteriId: kayit.musteriId, ad: "Sınıflandırılmamış Kayıtlar" },
      });
      kumeId = mevcutKume
        ? mevcutKume.id
        : (
            await prisma.uyusmazlikGrubu.create({
              data: { musteriId: kayit.musteriId, ad: "Sınıflandırılmamış Kayıtlar" },
            })
          ).id;
    }
    await prisma.musteriParaTrafigi.update({
      where: { id: kayit.id },
      data: { uyusmazlikGrubuId: kumeId },
    });
    baglanan += 1;
  }
  if (baglanan > 0) {
    console.log(`✓ Dosya Kümesi: ${baglanan} para kaydı için küme bağlantısı tamamlandı.`);
  }
}

// aciklama alani NOT NULL'a gecmeden once bos/null kayitlari doldurur.
async function paraKaydiAciklamasiBackfillEt() {
  const { count } = await prisma.musteriParaTrafigi.updateMany({
    where: { OR: [{ aciklama: null }, { aciklama: "" }] },
    data: { aciklama: "-" },
  });
  if (count > 0) {
    console.log(`✓ Para Kaydı: ${count} boş açıklama "-" ile dolduruldu.`);
  }
}

async function main() {
  await secenekListeleriniOlustur();
  await baslangicKullanicisiniOlustur();
  await gelistirmeKutusunuSenkronizeEt();
  await yinelenenKarsiTaraflariBirlestir();
  await yinelenenUyusmazlikGruplariniBirlestir();
  await menuOgeleriniOlustur();
  await formAlanDuzeniOlustur("dava-dosyasi", VARSAYILAN_DAVA_DOSYASI_ALAN_SIRASI);
  await formAlanDuzeniOlustur("musteri", VARSAYILAN_MUSTERI_ALAN_SIRASI);
  await tabloSutunDuzeniOlustur();
  await kumesizDosyalariBackfillEt();
  await kumesizParaKayitlariniBackfillEt();
  await paraKaydiAciklamasiBackfillEt();
}

main()
  .catch((hata) => {
    console.error(hata);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

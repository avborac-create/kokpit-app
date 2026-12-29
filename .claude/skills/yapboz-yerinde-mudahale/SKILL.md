---
name: yapboz-yerinde-mudahale
description: kokpit-app'te yeni bir sistem, form, panel, liste, alan ya da ayar kurarken kullanılır. "Yapboz" metodu ve "yerinde müdahale" ilkesi gereği her şey esnek, lego gibi parçalardan kurulur; kutu adı, veri türü ve zorunluluk kullanıcı tarafından yerinde değiştirilebilir.
---

# Yapboz metodu ve yerinde müdahale (yalnızca kokpit-app)

Kullanıcı kararı (22 Aralık 2026): Ortada bir sistem kurulacaksa sistem **her zaman esnek** olmalı. Mümkün olan her durumda kullanıcıya **"yerinde müdahale"** imkânı verilmeli: geliştiriciye (Claude'a) gerek kalmadan, kullanıcı ekranın içinde düzenleyebilmeli.

## 0. Temel kural (kullanıcı, 24 Aralık 2026)
Bir **parametre, ayar, güncelleme ya da değer** söz konusu olduğunda kullanıcıya **her zaman yerinde müdahale imkânı** tanımak esastır. **Veri girişi yapılan tüm alanlarda** mümkün mertebe bu kural geçerlidir (etiket, seçenek listesi, zorunluluk, varsayılan değer, sıra, görünürlük). Sabit kodlanmış bir seçenek listesi, etiket ya da varsayılan bırakmak istisnadır; bırakılırsa gerekçesi PR açıklamasında yazılır.
Ayrıca uygulamanın genelinde bu imkânın getirilebileceği yerler için **envanter + öncelik sırası çalışması** yürütülür (iş: "Yaygınlaştır yerinde müdahaleyi uygulamada"); mevcut altyapı yeniden kullanılır: `core/secenek` (seçenek listeleri), `core/form-duzeni` (alan düzeni), `core/arayuz-etiketi` (etiket), `core/tablo-duzeni` (sütunlar), `GenelPanelTanimi/GenelAlanTanimi` (serbest panel/alan).

## 1. Yapboz metodu
Sistem sabit bir blok değil, **parçalardan** (alan, panel, sekme, kutu) oluşur. Her parça ayrı ayrı eklenir, çıkarılır, yeniden adlandırılır, yeri değiştirilir. Sabit kodlanmış alan listesi yerine, kayıtlı bir **alan tanımı** (ad, tür, zorunluluk, sıra, görünürlük) üzerinden çizim yapılır. Yeni ihtiyaç = yeni parça; sistemi yeniden yazmak gerekmemeli.

## 2. Yerinde müdahale: kullanıcı neyi değiştirebilir
Her alan/kutu için, ekranın içinden:
- **Ad (etiket):** kutunun görünen adı. Hukuk terminolojisine uygun Türkçe kalır.
- **Veri türü:** yazı, uzun yazı, tarih, sayı, tutar (para), seçenek listesi, evet/hayır, kişi, dosya vb. Tür değişince mevcut değerler bozulmamalı; uyumsuzsa uyarı ver, dönüştürme önerme (bkz. 5).
- **Zorunluluk (üç kademe):**
  1. **İsteğe bağlı:** boş bırakılabilir.
  2. **Zorunlu (ilerlemeyi engeller):** dolmadan sonraki aşamaya geçilmez.
  3. **Zorunlu (görev panosuna gönderir):** o an doldurulamıyorsa kayıt engellenmez, eksik bilgi için görev açılır; alan dolunca görev otomatik kapanır.
- **Sıra, görünürlük, hangi dosya türünde çıkacağı** (temel paneller aynı kalır, türe göre alanlar değişir).
- Seçenek listelerinde seçenek ekleme/çıkarma/yeniden adlandırma.

### Satırın altına kutu ekleme (kullanıcı kararı, 25 Aralık 2026)
Uygulamanın **her ekranında, her bölümün içinde** (hazır bölümler dahil, yalnız ayrı "özel paneller" değil) kullanıcı istediği satırın **hemen altına** yeni kutu ekleyebilmeli. Örnek: Taraflar bölümünde "Karşı taraf" altına "Karşı taraf sıfatı". Akış: kutu ekle → ad ver → veri türünü seç → veriyi gir. Kayıt birden çoksa (ör. birden fazla karşı taraf) kutu her biri için ayrı tutulur.

Veri türlerinde **"Esnek"** (Excel hücresi gibi her türlü veriyi kabul eder) her zaman bulunur; yazı, sayı, tutar (lira) ve tarih de sunulur.

## 3. Yönetici standardı, kişisel ayar, varsayılana dön
- **Yönetici (admin)** herkes için geçerli standardı belirler.
- **Kullanıcı** bu standardın üstüne kendi kişisel düzenini kurar (görünürlük, sıra, kişisel alanlar).
- **"Varsayılana dön"** her zaman bir tıkla mümkündür: kişisel ayar silinir, yönetici standardına dönülür; yönetici de fabrika varsayılanına dönebilir.
- Zorunluluk ve veri türü gibi büronun düzenini etkileyen ayarlar yalnızca yönetici standardında değişir; kişisel ayar bunları gevşetemez (yalnız görünüm ve sıra kişiseldir).

## 4. Geri alma ve iz
- Her düzenleme **geri alınabilir** (son değişiklikleri geri al, sürüm/"önceki hâl"); silmek yerine **gizle/arşivle**.
- Kim, ne zaman, neyi değiştirdi **iz kaydı** olarak tutulur.
- Değişiklik öncesi küçük bir önizleme ("şu an böyle görünüyor") göster; yanlış basışa karşı onay iste.

## 5. Kayıtlı veriye dokunma
- Etiket, sıra, görünürlük, zorunluluk değişikliği **yalnızca arayüz/alan tanımı** katmanında olur; kayıtlı veri, klasör kayıtları ve veritabanı alanları (sütun adları) **değişmez**.
- Veri türü değişince eski kayıtlar silinmez ve sessizce dönüştürülmez; uyumsuz değerler olduğu gibi korunur, işaretlenir. Canlı veriyi dönüştüren migration ancak kullanıcıya sorularak yapılır (bkz. `yayin-izni` kritik karar istisnaları).
- Alan silinirse veri silinmez, alan "gizli" olur ve geri getirilebilir.

## 6. Teslimden önce kontrol listesi
1. Sabit kodlanmış etiket/tür/zorunluluk var mı? Varsa alan tanımına taşı.
2. Kullanıcı bunu yerinde (Claude'suz) değiştirebiliyor mu? Nereden?
3. Yönetici standardı + kişisel ayar + varsayılana dön var mı? Yoksa açıkça belirt.
4. Yanlış girerse: düzeltme, geri alma, görev haline getirme, iz (proje kuralındaki "hata payı" listesi).
5. Kayıtlı veriye dokunuluyor mu? (Hayır olmalı.)

## 7. Diğer skill'lerle ilişki
Bu skill **tasarım değil, esneklik ilkesidir**. Yeni bir yerleşim/arayüz gerekiyorsa ayrıca `tasarim-onay-paneli` ve `pratik-onizleme-usulu` çalışır; yayın aşamasında `yayin-izni` geçerlidir. Tam dizin için `.claude/skills/README.md`.

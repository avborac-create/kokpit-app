# Muhasebe / finans yol gösterici belgeler

Bu klasör, Kokpit'te muhasebe/finans konusunda yapılan her revizyon ve geliştirmenin **iskeleti** olarak kullanılan iki belgeyi içerir. Belgelere yüzde yüz bağlı kalınmaz; kullanıcının ihtiyacı ve mevcut sistem esas alınır, belgeler temel mantığı verir. (Kural: kök `CLAUDE.md` → "Muhasebe / finans yol göstericisi".)

| Dosya | İçerik |
|---|---|
| `tekduzen-hesap-plani.pdf` (89 s.) | Tekdüzen Hesap Planı: sınıf/grup/hesap listesi ve açıklamalar |
| `genel-muhasebe-1.pdf` (27 s.) | Genel Muhasebe I ders notu: tekdüzen sistem, kodlama, hesapların işleyişi, yevmiye örnekleri, dönem sonu işlemleri |

PDF'lerden okunan özet (ayrıntı için PDF'e bakın):

## 1. Kodlama mantığı
- Hesap kodu 3 hane: **1. hane sınıf, 2. hane grup, 3. hane sıra no** (100 Kasa → 1 Dönen Varlık / 10 Hazır Değerler / 0).
- Sınıflar: 1 Dönen Varlıklar · 2 Duran Varlıklar · 3 Kısa Vadeli Yabancı Kaynaklar · 4 Uzun Vadeli Yabancı Kaynaklar · 5 Özkaynaklar · 6 Gelir Tablosu · 7 Maliyet · 8 Serbest · 9 Nazım.
- 1–5 bilanço hesapları (1–2 aktif, 3–5 pasif); 6 gelir tablosu; 7 maliyet; 9 nazım.
- Hesap grubu/ana hesap adı ve kodu **değiştirilmez**; alt hesaplar (100.01, 120.01 …) serbestçe açılır.
- (-) işaretli hesaplar düzenleyici hesaptır (ör. 103 Verilen Çekler, 122/129 karşılıklar, 257 Birikmiş Amortisman); bilançoda karşıt tarafta eksi değer olarak gösterilir.

## 2. İşleyiş kuralları (Kokpit'e uyarlanabilir)
- **Çift taraflı kayıt**: her yevmiye maddesinde borç toplamı = alacak toplamı; tarihli, açıklamalı, alt hesap detaylı.
- **100 Kasa** daima borç bakiyesi verir veya sıfırdır; alacak bakiyesi vermez.
- **101 Alınan Çekler**: portföyde (120/121 alt hesabı) → tahsilde → tahsil/ciro edilince alacak.
- **102 Bankalar**: yatan/tahsil edilen borç, çekilen/ödenen alacak.
- **103 Verilen Çekler ve Ödeme Emirleri (-)**: çek verilince alacak; bankadan ödenince borç (bilançoda pasif tarafta, düzenleyici).
- **120 Alıcılar / 121 Alacak Senetleri** (alt hesap: portföy, tahsilde, protestolu): alacak doğunca borç, tahsil edilince alacak. Süresinde ödenmeyen → 128 Şüpheli Ticari Alacaklar; karşılık 129 (gider 654).
- **320 Satıcılar / 321 Borç Senetleri**, **191 İndirilecek KDV / 391 Hesaplanan KDV**, **600 Yurt İçi Satışlar**, **153 Ticari Mallar**, **770 Genel Yönetim Giderleri**, **126 Verilen Depozito ve Teminatlar**, **642 Faiz Gelirleri**, **193 Peşin Ödenen Vergiler**.
- Hukuk bürosu için tipik karşılıklar (uyarlanır): avukatlık ücreti/ciro → 600 Yurt İçi Satışlar ya da 649/6xx; müvekkil adına alınan/ödenen masraf ve avanslar → 120/340/136/195/196 gibi hesaplar; gider → 770.

## 3. Hata / uyuşmazlık düzeltme mantığı (Kokpit'in "hata payı" kuralıyla örtüşür)
- **Sayım farkı** (fiili envanter ≠ kayıt): fazlalık → **397 Sayım ve Tesellüm Fazlaları** (geçici pasif) alacak; nedeni bulunursa ilgili hesaba (ör. 120 Alıcılar) devredilir, bulunamazsa **679 Diğer Olağandışı Gelir** a. Noksanlık → **197 Sayım ve Tesellüm Noksanları** (geçici aktif) borç; neden bulunursa ilgili hesaba (ör. 135 Personelden Alacaklar, 321), bulunamazsa **689 Olağandışı Gider ve Zararlar**.
  - Çıkarım: tutar uyuşmazlığı **silinmez**, geçici hesapta/görevde tutulur, sebep bulununca kapatılır; kapatılana kadar açık kalır.
- **Ters kayıt / düzeltme kaydı**: yanlış kayıt silinmez, düzeltici yevmiye ile giderilir.
- **Dönem sonu**: fiili envanter ↔ muhasebe içi envanter denkleştirme, faiz tahakkuku, reeskont (122), karşılık (129), kesin mizan (borç = alacak toplamı, borç kalan = alacak kalan), bilanço (aktif = pasif).

## 4. Kullanım notu
- Yeni bir finans/muhasebe ekranı, rapor ya da kuralı tasarlarken: önce ilgili hesabın PDF'deki **işleyişine** bak; Kokpit'in mevcut yapısı belgeyle çelişiyorsa mevcut yapıyı bozma, farkı ve gerekçeyi kullanıcıya yaz.
- PDF'ler Vercel'e gitmez (`.vercelignore`).

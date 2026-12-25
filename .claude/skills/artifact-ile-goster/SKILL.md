---
name: artifact-ile-goster
description: kokpit-app'te kullanıcıya gösterilecek her arayüz/tasarım değişikliğini (canlıya alınmış ya da alınacak olsa bile) ayrıca Artifact olarak da göstermek için kullanır. Canlıda gösterilse bile örnek veriyle etkileşimli bir Artifact önizlemesi de hazırlanır ve bağlantısı yanıta konur.
---

# Canlıda göstersen bile Artifact ile de göster (yalnızca kokpit-app)

## 1. Kullanıcı kararı (25 Aralık 2026, kullanıcının kendi sözleriyle)
"Canlıda göstersen bile bana artifact ile de göster." Kullanıcı bunun kalıcı bir kural (skill) olmasını istedi.

## 2. Ne zaman
Kullanıcıya görünen bir değişiklik teslim edilirken (yeni ekran, liste/tablo düzeni, kart, panel, görünüm seçeneği, aday katalog): canlıya alınmış, alınacak ya da yayın bekliyor olsa da.
Veri, sunucu, betik gibi arayüzü etkilemeyen işler kapsam dışıdır.

## 3. Nasıl
- Artifact (Design türü) hazırlanır; **koyu modda**, **örnek veriyle** ve etkileşimli olur (seçici, açılır kart, yan panel gibi gerçek kullanım akışı çalışır). `pratik-onizleme-usulu` ve `tasarim-onay-paneli` ile birlikte uygulanır.
- Örnek veride gerçek müvekkil adı, dosya numarası ya da özel bilgi kullanılmaz.
- Artifact canlı uygulamanın **aynısını** göstermelidir; canlıda farklıysa Artifact'ı canlıya göre güncelle ya da farkı yanıtta açıkça yaz.
- Aynı konu için yeni Artifact açma; mevcut Artifact bağlantısını güncelle.
- Yanıtta Artifact bağlantısı verilir ve "oluşturdum/güncelledim" denir ("yayınladım" denmez; Artifact kullanıcıya özeldir).
- Geri bildirim kartı (Beğendim / Revizyon istiyorum / Detay ver) bu bağlantıyla birlikte sorulur.

## 4. Sınır
Artifact canlı veriye bağlanmaz; yalnız önizlemedir. Canlıya alma kararları `yayin-izni` skill'ine göre verilir.

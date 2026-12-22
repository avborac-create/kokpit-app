---
name: hatali-veri-geri-alma
description: kokpit-app'te her geliştirme ve PR'da, veri girilen her yerde hatalı girişin engellenmesi, düzeltilmesi ve geri alınması yolunu kurmak ve teslimden önce denetlemek için kullan.
---

# Hatalı veri girişinin geri alınması / düzeltilmesi

Kullanıcı kuralı (22 Ara 2026): "Her tür PR ya da geliştirmede hatalı veri girişinin geri alınmasının ya da düzeltilmesinin bir yolu olmalıdır."

Veri girişi içeren her PR'da, birleştirmeden önce şunları yanıtla:

1. **Engelleme:** Belli hata (imkânsız tarih, yarım giriş, eksi tutar) kaydedilmiyor mu? Kuşkulu ama olabilir değer (geçmiş tarih, hafta sonu) için onay soruluyor mu? Kural sunucuda da var mı?
2. **Kaydetmeden önce:** Alan temizlenebiliyor ve vazgeçilebiliyor mu?
3. **Kaydettikten sonra:** Değiştirilebiliyor, kaldırılabiliyor ve "Geri al" ile önceki değere dönülebiliyor mu?
4. **İz:** Kimin, ne zaman, neyi değiştirdiği kayıtlı mı?
5. **İşlenmiş kayıt:** Onaylanmış kayıt için düzeltme yolu (ters kayıt, yetkili düzeltmesi) var mı? Yoksa bunu kullanıcıya açıkça söyle.
6. **Telefon:** iPhone tarih/saat seçicisindeki "Reset" tuşuna güvenme; React'in değer dayattığı (controlled) tarih alanlarında etkisiz kalabiliyor. Görünür bir "Temizle" düğmesi koy.

PR açıklamasına "Hata düzeltme yolu:" satırı ekle.

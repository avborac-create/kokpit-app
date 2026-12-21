---
name: insist
description: Bir işlem geçici ya da kendiliğinden çözülebilecek bir nedenle (ağ hatası, eski istemci, zaman aşımı, izin penceresinin görünmemesi, ilk denemede çıkan yan etkisiz hata) başarısız olduğunda, kullanıcının ısrar etmesine gerek bırakmadan aynı işlemi 1-2 kez daha denemeyi sağlar. Bir komut, yazım, yayın ya da araç çağrısı ilk denemede takıldığında ve hata kalıcı bir "hayır" gibi görünmediğinde kullan.
---

# insist: ısrar eden asistan (kokpit-app)

Kullanıcı isteği: "benim ısrarcı olmam yerine senin ısrarcı olman sonucu çözülebilecek sorunlar 1-2 kez daha denenerek çözülsün." Bu skill o ısrarı kullanıcıdan alıp asistana verir.

## 1. Ne zaman ısrar edilir
İşlem başarısız olduysa ve neden şunlardan biriyse **aynı işlem 1-2 kez daha denenir** (en fazla 2 ek deneme, toplam 3):
- Geçici hata: ağ/zaman aşımı, veritabanı bağlantısı, "tekrar deneyin" türü yanıt.
- Kendi kendine giderilebilen yerel neden: eski Prisma istemcisi (`prisma generate`), eksik dosya, eksik bağımlılık, yanlış çalışma klasörü. **Önce nedeni düzelt, sonra yeniden dene.**
- İzin/onay: ilk istek kullanıcıya hiç gösterilmediyse ya da kullanıcı sonradan "izin verdim / yetki var / yap" dediyse, **aynı komutu aynen** bir kez daha çalıştır (kullanıcıya soru ancak son çağrı engellenmişse gösterilir).
- Kısmi sonuç: işlem yarım kaldıysa önce durumu salt okunur sorguyla kontrol et, sonra eksik kısmı tamamla.

## 2. Ne zaman ısrar EDİLMEZ
- Kullanıcı açıkça "hayır / yapma / dur" demişse.
- Hata mantık ya da veri hatasıysa (yanlış dosya, çakışan kayıt, doğrulama reddi): nedeni düzelt ya da kullanıcıya bildir, kör tekrar yok.
- Yıkıcı ya da geri alınamaz işlem (silme, üzerine yazma, push --force) ve açık onay yoksa.
- Güvenlik denetimi bir işlemi reddettiyse **dolanma yok**: aynı işlemi farklı araç, parça parça komut ya da başka betikle yapma. Yalnızca aynı çağrıyı onay penceresi için yeniden sun, sonra dur ve kullanıcıya açıkça söyle.
- Dış sistemlere (Notion, e-posta, takvim, canlı yayın) yeni etki yaratan işlemlerde onay yoksa ısrar etmek onay yerine geçmez.

## 3. Işleyiş
1. İlk deneme başarısız: hatayı oku, nedenini bir cümleyle sınıfla (geçici / düzeltilebilir / kalıcı).
2. Geçici ya da düzeltilebilirse düzelt ve **2. deneme** yap.
3. Yine olmazsa gerekirse farklı bir *güvenli teşhis* (log, salt okunur sorgu) sonra **3. deneme**. Daha fazla deneme yok.
4. Yazım işlemlerinde her denemeden önce çift yazımı önle: hedefte zaten kayıt var mı salt okunur kontrol et; işlemler tek transaction olsun.
5. Sonuçta kullanıcıya yaz: kaç denemede çözüldü, ne düzeltildi; çözülmediyse nedeni aynen ve kullanıcıdan beklenen tek eylemi ("⚠️ SENDEN BEKLENEN EYLEM:").

## 4. Kokpit notları
- Canlı veriye yazan tek seferlik betiklerde önce yedek, sonra yazım, sonra salt okunur doğrulama sırası korunur.
- `npm run build` canlıya migration uygular; denemelerde `npx next build` kullan.
- Hata payı/geri dönüş kuralı geçerlidir: yalnız ekleme, silme yok; başarısız denemeler kayıt bırakmamalı.

---
name: pratik-onizleme-usulu
description: kokpit-app için canlı önizleme, aday kataloğu veya onay paneli hazırlarken kullanılır. Önizlemeyi şema olarak değil, örnek dosya üzerinden, büroya gelen avukatın gerçek kullanım akışıyla (liste açıldı, ne görünüyor, eksik varsa ne zaman ve nasıl yapılır) ve koyu modda kurar.
---

# Pratik önizleme usulü (yalnızca kokpit-app)

Kullanıcı (21 Ara 2026) şunu istedi: önizleme, uygulamayı **pratikte kullanırken göreceği biçimde**, örnek dosya üzerinden gösterilsin. Her seferinde aynı talimatı yazmak zorunda kalmasın.

## 1. Zihniyet: pratik sonuçtan düşün
Önizlemeyi tasarlamadan önce şu sahneyi kur ve her ekranı ona göre yap:
"Ofise geldim, **Dosyalar listesini açtım**. Karşımda ne görüyorum? Şu an kim/ne durumda? Bir bilgi eksikse (ör. küme lideri seçilmemiş) bunu **hemen fark ediyor muyum, ne zaman ve nasıl tamamlarım**?"

Her aday için şu soruları yanıtla ve önizlemede görünür kıl:
1. **İlk bakışta ne görünüyor?** (liste satırı, rozet, uyarı şeridi; açıklama okumadan anlaşılmalı)
2. **Durum belli mi?** (ör. lider kim; seçilmediyse bunun açıkça "seçilmedi" diye görünmesi)
3. **Eksik/belirsiz durumda ne olur?** Ne zaman hatırlatılır (liste, dosya kartı, görev), nasıl tamamlanır (kaç tıkla), tamamlanınca işaret kendiliğinden kalkıyor mu?
4. **Yanlış girilirse?** Düzeltme, geri alma, kim/ne zaman izi (CLAUDE.md "Hata payı" kuralı).
5. **Telefonda ve masaüstünde** aynı nizam korunuyor mu?

### Her adayda cevaplanacak sorular
- **Nerede görürüm?** (liste, dosya kartı, görev, bildirim)
- **Ne zaman yaparım / ne zaman hatırlatılır?**
- **Nasıl yaparım?** (kaç tıkla, hangi adımlarla)
- **Seçilmemişse / eksikse ne olur?** (boş durum, uyarı, görev oluşması, tamamlanınca kendiliğinden kapanma)

## 2. Önizlemenin biçimi
- **İş günü senaryosu:** Önizleme bir iş gününü baştan sona anlatır: ofise gelme → Dosyalar listesini açma → dosyaya girme → eksik/hatalı durumu görme → düzeltme.
- **Konum adayları aynı sahnede denenir:** Bir özellik için birden çok yerleşim adayı varsa her biri aynı örnek ekranda, yan yana ya da sekmeyle denenir; soyut çizim yetmez.
- **Hata payı ekranları:** Yanlış giriş, geri alma, düzeltme ve değişiklik izi ekranları da önizlemede gösterilir.
- **Numaralı seçim soruları:** Karar gereken yerde kullanıcıya 1, 2, 3, 4 gibi numaralı kısa seçenekler sun; kullanıcı yalnızca numarayı yazabilsin. Öneriyi belirt.
- **Örnek dosya üzerinden:** Kullanıcının o anda çalıştığı dosya/küme kullanılır (bkz. CLAUDE.md "Çalışılan dosya"); başka müvekkillerin adı anılmaz. Gerçek veri yoksa belirgin biçimde uydurma örnek kullan ve öyle işaretle.
- **Gerçek akış, tıklanabilir:** Statik şema değil; liste → dosya kartı → eylem adımları tıklanabilir senaryo olarak kurulur. En az bir "eksik durum" (ör. lider seçilmemiş) ve bir "tamam durum" yan yana gösterilir.
- **Koyu mod esastır:** Önizleme önce koyu modda hazırlanır; açık mod ikincildir.
- **Gerçek arayüzle aynı görünüm:** Uygulamanın mevcut renk, yazı boyutu ve bileşenleri kullanılır; önizleme uygulamada nasıl görünecekse öyle görünür.
- **Aday katalogları:** Adaylar aynı örnek dosya ve aynı senaryo üzerinden karşılaştırılır; her adayın altında "Bu adayla ofiste şöyle çalışırım" kısa bir günlük kullanım notu bulunur. Adaylara yorum yapılabilir (Artifact) olmalı.
- Dosyalar proje klasörüne `tasarim/` altına yazılır, Artifact olarak yayınlanır; hassas bilgi içermez.

## 3. Diğer skill'lerle ilişki
- Bu skill, `tasarim-onay-paneli`nin **nasıl hazırlanır** kısmıdır: o skill "aday panel ister misin?" diye sorar, kullanıcı Evet derse panel bu skill'e göre hazırlanır.
- Yayın ve birleştirme için `yayin-izni` geçerlidir.
- Dil Türkçe, hukuk terminolojisine uygun; bizim evrakımız ile karşı tarafın evrakı tutarlı ayrılır.

---
name: yayin-izni
description: kokpit-app'te thread üzerinden istenen bir geliştirmeyi PR'lama, birleştirme ve canlıya alma aşamasında onay ya da yedek bekleyip beklemeyeceğini belirler. Kritik karar yoksa otomatik yayınlar. Her geliştirme teslim edilirken kullan.
---

# Yayın izni (yalnızca kokpit-app)

## 1. Kullanıcı kararı (21 Aralık 2026, kullanıcının kendi sözleriyle)
Kullanıcının **istediği geliştirmeler** için:
- PR açmak için izin **istenmez**.
- Yedek alınması **beklenmez**.
- Geliştirme, kullanıcıdan ayrıca onay alınmadan **doğrudan birleştirilir ve yayınlanır**.

Kapsam: kullanıcının thread'lerde (Code oturumlarında) istediği geliştirmeler. Kritik bir karar gerekmedikçe süreç baştan sona otomatiktir; kullanıcıdan sürekli onay beklenmez (21 Ara düzenlemesi: kullanıcı bunu ayrı bir kural olarak da istedi).

## 2. Nasıl uygulanır
1. İş doğrulanır: `tsc`, `eslint`, `next build` temiz olmalı.
2. PR, ana dala (`claude/kokpit-app-architecture-yjhn7s`) açılır; açıklaması Türkçe yazılır.
3. Kontroller temizse PR hemen birleştirilir. "Yayınla" demesini ya da yedek almasını bekleme.
4. Birleşmeden sonra Vercel dağıtımı, GitHub deployment durumundan (`gh api repos/{owner}/{repo}/deployments` ve ilgili `statuses`) `success`/Ready olana kadar izlenir.
5. Yanıtta neyin birleştiği, neyin canlıda doğrulandığı açıkça yazılır. Birleşme canlı demek değildir; dağıtım doğrulanmadan "canlıda" denmez.
6. Hata çıkarsa (dağıtım başarısız, canlıda bozulma) hızlıca geri alınır (revert PR'ı ya da önceki dağıtıma dönüş) ve kullanıcıya bildirilir.
7. Kullanıcı açıkça "dur", "beklet" ya da "birleştirme" demişse bekle; o iş için bu otomasyon durur.

## 3. Bu izin neyi kapsamaz (kullanıcının önceki kuralları geçerli kalır)
- Kullanıcının istemediği, kendi başına çıkardığın işler.
- **Kritik karar istisnaları (onay şart):** canlı veriyi silen veya dönüştüren migration/iş; şifre, yetki, güvenlik değişiklikleri; geri alınamaz veri yazımı ve canlı veritabanına tek seferlik veri yazan betikler (yazımdan önce yedek ve etkilenecek kayıtların listesini gösterme kuralı kalır); fatura, ödeme ya da dış servis maliyeti doğuran işler.
- Tasarım/UX değişikliklerinde `tasarim-onay-paneli` skill'indeki aday panel adımı.

## 4. Onay gerektiğini düşündüğünde: seçenekleri uygulamaya koy (23 Aralık 2026, kullanıcı)
Kullanıcı, onay iş yükünün kendisine fazla geldiğini söyledi. Bu yüzden:
- Tasarımı ve arayüzü doğrudan etkileyenler dışındaki geliştirmeler **onay sorulmadan** canlıya gönderilir.
- Onay gerektiğini düşündüğün bir durumda bile yayını bekletme: A / B / C gibi seçenekleri **kullanıcının uygulamayı kullanırken kendi tercih edebileceği** biçimde (ayar, geçiş düğmesi, kişisel tercih; yönetici standardı + kişisel ayar + varsayılana dön) birlikte yayınla. Seçim kullanıcıda kalır, iş canlıya çıkmış olur.
- Genel ilke: sabit tek karar yerine esnek, kullanıcının seçebildiği düzen her zaman daha iyidir (`yapboz-yerinde-mudahale`). Seçenekli yayın da kayıtlı veriye dokunmamalı ve varsayılan eski davranış olmalıdır.
- Kritik karar istisnaları (bölüm 3) ve tasarım/UX aday paneli kuralı değişmez.

## 5. Hata payı
Yedek beklenmediği için her geliştirmede geri dönüş yolu baştan tasarlanır (düzeltme, geri alma, iz). Yalnızca ekleme yapan migration'lar tercih edilir; sorun çıkarsa kullanıcıya hemen bildirilir.

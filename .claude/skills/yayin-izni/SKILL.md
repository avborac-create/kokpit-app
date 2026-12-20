---
name: yayin-izni
description: kokpit-app'te kullanıcının istediği bir geliştirmeyi PR'lama, birleştirme ve yayınlama aşamasında onay ya da yedek bekleyip beklemeyeceğini belirler. Kullanıcının istediği her geliştirme teslim edilirken kullan.
---

# Yayın izni (yalnızca kokpit-app)

## 1. Kullanıcı kararı (21 Aralık 2026, kullanıcının kendi sözleriyle)
Kullanıcının **istediği geliştirmeler** için:
- PR açmak için izin **istenmez**.
- Yedek alınması **beklenmez**.
- Geliştirme, kullanıcıdan ayrıca onay alınmadan **doğrudan birleştirilir ve yayınlanır**.

## 2. Nasıl uygulanır
1. İş doğrulanır: `tsc`, `eslint`, `next build` temiz olmalı.
2. PR, ana dala (`claude/kokpit-app-architecture-yjhn7s`) açılır; açıklaması Türkçe yazılır.
3. PR hemen birleştirilir. "Yayınla" demesini ya da yedek almasını bekleme.
4. Yanıtta neyin birleştiği, neyin canlıda doğrulandığı açıkça yazılır. Birleşme canlı demek değildir; Vercel dağıtımı doğrulanmadan "canlıda" denmez.

## 3. Bu izin neyi kapsamaz (kullanıcının önceki kuralları geçerli kalır)
- Kullanıcının istemediği, kendi başına çıkardığın işler.
- Canlı veriyi silen veya dönüştüren migration, geri alınamaz veri işlemi, şifre/kimlik işleri, canlı veritabanına tek seferlik veri yazan betikler: önce kullanıcıya sorulur.
- Tasarım/UX değişikliklerinde `tasarim-onay-paneli` skill'indeki aday panel adımı.

## 4. Hata payı
Yedek beklenmediği için her geliştirmede geri dönüş yolu baştan tasarlanır (düzeltme, geri alma, iz). Yalnızca ekleme yapan migration'lar tercih edilir; sorun çıkarsa kullanıcıya hemen bildirilir.

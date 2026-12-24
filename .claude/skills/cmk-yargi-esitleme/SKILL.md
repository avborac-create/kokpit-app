---
name: cmk-yargi-esitleme
description: kokpit-app'te CMK Dosyaları için istenen bir geliştirme Yargı Dosyaları'na (ya da tersi) uygulanabiliyorsa, uygulamadan önce kullanıcıya tıklanabilir kartla sorar.
---

# CMK ↔ Yargı eşitleme sorusu (yalnızca kokpit-app)

## 1. Kullanıcı kararı (23 Aralık 2026)
Kullanıcı, bundan sonraki her geliştirmede şunun sorulmasını istedi:
- **CMK Dosyaları** için istenen bir geliştirme, uygulanabildiği ölçüde **Yargı Dosyaları'nın tamamına** da uygulanacak mı?
- **Yargı Dosyaları** için istenen bir geliştirme (liste, sütun, alan, panel, süzme vb.) **CMK Dosyaları'na** da uygulanacak mı?

## 2. Nasıl uygulanır
1. İş istendiğinde, işin CMK ya da Yargı tarafına ait olup olmadığına bak ve diğer tarafta karşılığı (aynı liste, alan, panel, ekran) var mı kontrol et.
2. Karşılığı varsa ve geliştirme oraya uygulanabiliyorsa, kod yazmadan önce kullanıcıya **tıklanabilir seçenekli kart** sor (`eylem-karti-anket`): "Her ikisine de uygula" / "Yalnız bu bölüme uygula" / "Detay ver". Kartla birlikte ilgili önizleme/artifact bağlantısını da mesaja yaz.
3. Cevap gelene kadar yalnız istenen tarafta ilerle; cevaba göre karşı tarafı aynı PR'a ya da ayrı küçük PR'a ekle.
4. Uygulanamıyorsa (alan o türde yok, iş akışı farklı) bunu kısaca yaz; sorma.
5. Seçim PR açıklamasında (Türkçe) belirtilir: "CMK/Yargı eşitlemesi: …".

## 3. Sınırlar
- Kayıtlı veriye dokunulmaz; yalnız arayüz/davranış eşitlenir. Görünen adlar CMK ve Yargı için tutarlı kalır.
- Dosya türüne özgü alanlar (ör. CMK türü) karşı tarafa zorla taşınmaz.
- Eşitleme yeni veri girişi getiriyorsa `hatali-veri-geri-alma` geçerlidir.
- Yayın akışı `yayin-izni` skill'ine göredir.

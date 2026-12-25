# kokpit-app skill dizini

Skill'ler `.claude/skills/<ad>/SKILL.md` altındadır. Tasarım/geliştirme yaparken sırayla şu sorular sorulur:

| Aşama | Skill | Ne zaman |
|---|---|---|
| 1. Kurgu | `yapboz-yerinde-mudahale` | Yeni sistem, form, alan, panel, ayar: esnek parçalar, yerinde düzenleme, yönetici standardı + kişisel ayar, geri alma, kayıtlı veriye dokunmama |
| 2. Tasarım | `tasarim-onay-paneli` | Arayüz/UX değişikliği: önce Evet/Hayır/Kararsızım/Beklet ile aday panel sorulur |
| 3. Önizleme | `pratik-onizleme-usulu` | Aday katalog/canlı önizleme: örnek dosya, gerçek kullanım akışı, koyu mod |
| Her aşama | `hatali-veri-geri-alma` | Veri girilen her yerde hatalı girişi engelleme, düzeltme, geri alma |
| Her geliştirme | `cmk-yargi-esitleme` | CMK Dosyaları için istenen iş Yargı Dosyaları'na (ya da tersi) uygulanabiliyorsa tıklanabilir kartla sor |
| Her teslim | `artifact-ile-goster` | Kullanıcıya görünen her değişiklik canlıda gösterilse bile örnek veriyle etkileşimli Artifact olarak da gösterilir |
| 4. Yayın | `yayin-izni` | PR, birleştirme, canlıya alma: kritik karar yoksa onay ve yedek beklenmez |

## Hesap düzeyi skill'ler (depoda değil)
`eylem-karti-anket` (eylem/karar için tıklanabilir kart), `deploy-without-friction` (sürtünmesiz yayın, ardından Beğendim/Revizyon kartı), `insist` (geçici engelde 1-2 kez daha dene).

## Çakışmalar ve öncelik
- **`deploy-without-friction` ile `tasarim-onay-paneli`:** ikisi de arayüz değişikliğinde devreye girer. Arayüzü doğrudan etkileyen ya da köklü işlerde önce aday katalog gelir (`tasarim-onay-paneli` kazanır); katalog onaylandıktan sonra yayın akışı çalışır.
- **`yayin-izni` ile eski "yedek/YAYINLA kartı" notları:** 21 Ara 2026 kararı geçerli; kritik karar yoksa onay ve yedek beklenmez. Canlı veriyi silen/dönüştüren migration, güvenlik, ödeme ve şifre işleri hâlâ önce sorulur.
- **`yapboz-yerinde-mudahale` ile `yayin-izni`:** alan türü değişimi gibi canlı veriyi dönüştürecek bir adım kritik karardır; önce sor.
- **`tasarim-onay-paneli` ile `pratik-onizleme-usulu`:** tamamlayıcıdır; ilki "sorulsun mu", ikincisi "nasıl hazırlansın".

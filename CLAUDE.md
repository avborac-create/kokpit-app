@AGENTS.md

# Çalışma kuralları (kullanıcı talimatı, kalıcı)

- **Görevler:** Kullanıcının her mesajı (oturum içinde ara mesajlar dahil) bir görevdir. Hepsini topla, aktif işten sonra sırayla bitir; hiçbirini açıkta bırakma. Kuyruktaki işler hafızadaki `kokpit-is-sirasi` notunda tutulur; kullanıcı yeni bir şey istemese bile sıradakine geç.
- **Deploy (toplu, 2026-12-05 kullanıcı kararı — Vercel depolama sınırı):** Her doğrulanmış değişiklik `tsc` + `eslint` + `next build` temizse **yerelde commit edilir, hemen push edilmez**. Biriken commitler **günde bir kez** (iş sonunda) ya da kullanıcı "yayınla" deyince tek seferde yayınlanır: `node -r dotenv/config scripts/yerel-yedek-al.mjs` → `git push origin claude/kokpit-app-architecture-yjhn7s`. Canlıyı bozan acil hata düzeltmesi hemen yayınlanır. Yanıtta neyin yayında, neyin yayın beklediği açıkça yazılır. İstisna: canlı veriyi silen/dönüştüren migration, geri alınamaz veri işlemi, şifre/kimlik işleri, canlı DB'ye tek seferlik veri yazan betikler için önce sor.
- **Kullanıcıdan eylem beklenirse** yanıtın sonuna "⚠️ SENDEN BEKLENEN EYLEM:" bloğu koy.
- Dil Türkçe; kullanıcı avukat, teknik olmayan açıklama ister.
- **Kanban paneli:** Oturumdaki tüm görevler için yan panelde Kanban panosu (Artifact; kolonlar Yapılıyor / Sırada / Tamamlandı) açık tutulur; her yeni kullanıcı mesajı bir kart olur, her partide pano aynı Artifact bağlantısına yeniden yayınlanır. Pano müvekkil adı gibi hassas bilgi içermez.
- **Çalışılan dosya:** Test, örnek ve doğrulama, kullanıcının o anda içinde bulunduğu müvekkil/dosya üzerinden yapılır; başka müvekkillerin adı anılmaz.
- **Hata payı / geri dönüş tasarımı (her geliştirmede, istenmese de):** Kullanıcının geçmiş revizyonlarını ve büronun genel ihtiyacını gözeterek her geliştirmeye şu güvenlik seçeneklerini baştan koy: (1) girilen veriyi **düzeltme** (yanlış tutar/tarih/kişi/dosya gibi), (2) **geri alma / iptal** (silmek yerine mümkünse geri alınabilir), (3) o an işlem yapılamıyorsa (dekont yok, bilgi eksik, yetki yok) **görev haline getirme** ve sonradan tamamlanınca görevin otomatik kapanması, (4) kimin ne zaman değiştirdiğinin izi, (5) onaylanmış/işlenmiş kayıtlar için de düzeltme yolu (ters kayıt ya da yetkili düzeltmesi) — yoksa bunu açıkça belirt. Yeni bir giriş formu, liste ya da işlem eklerken "bunu yanlış girerse ne yapar?" sorusunu teslimden önce yanıtla.
- **Tamamlanma bildirimi:** Kullanıcının istediği ama henüz hayata geçmemiş (bekleyen/açık) her iş tamamlandığında yanıtta "Tamamlandı: …" diye mutlaka bildirilir; hâlâ bekleyenler kısaca listelenir. Açık işler hafızadaki `kokpit-is-sirasi` notunda tutulur.
- **Geliştirmeler paneli:** Kullanıcının istediği her geliştirme, işe başlamadan önce Kokpit'teki "Geliştirmeler" paneline (`/kokpit/gelistirmeler`, tablo `gelistirmeler`) kaydedilir; başlayınca/testte/yayında durumu güncellenir. İki durum: iş akışı (Talep, Planlandı, Yapılıyor, Test, Yayında, Reddedildi) ve olgunluk (Prototip, Beta, Kararlı, LTS, Kaldırılıyor). Yeni özellik Prototip/Beta başlar.


kokpit-app içinde tasarım veya UX değişikliklerinde önce `tasarim-onay-paneli` skill'ini uygula.
- **Yayın izni (21 Ara 2026):** Kullanıcının istediği geliştirmelerde PR/birleştirme/yayın için onay ya da yedek beklenmez; ayrıntı ve istisnalar `yayin-izni` skill'inde (`.claude/skills/yayin-izni/SKILL.md`).

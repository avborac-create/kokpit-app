-- Nakit Kasa: belge turu, degisiklik izi ve silmek yerine geri alinabilir iptal. Yalniz ekleme yapar.
ALTER TABLE "kasa_hareketleri" ADD COLUMN IF NOT EXISTS "belge" TEXT;
ALTER TABLE "kasa_hareketleri" ADD COLUMN IF NOT EXISTS "gecmis" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "kasa_hareketleri" ADD COLUMN IF NOT EXISTS "iptalZamani" TIMESTAMP(3);
ALTER TABLE "kasa_sayimlari" ADD COLUMN IF NOT EXISTS "iptalZamani" TIMESTAMP(3);
ALTER TABLE "kasa_sayimlari" ADD COLUMN IF NOT EXISTS "iptalEden" TEXT;

INSERT INTO "gelistirmeler" ("id","baslik","aciklama","modul","akis","olgunluk","guncellemeTarihi") VALUES
('gel-finans-acilir-menu','Finans açılır menüsü','Finans altında Tahsilat Tablosu (Genel), Sigorta Tahsilat Tablosu, Nakit Kasa ve Müvekkil Nakit Akışı; diğer ekranlar Finans sayfasında katlı durur','Finans','YAYINDA','BETA',NOW()),
('gel-nakit-kasa','Nakit Kasa','Gelen, giden ve kalan nakit tek tabloda; bakiye kasa sayımından yürür; personele verilen nakit ayrı izlenir','Finans','YAYINDA','BETA',NOW()),
('gel-muvekkil-nakit-akisi','Müvekkil Nakit Akışı','Bütün verisini Tahsilat Tablosu''ndan alır: hangi müvekkilden ne kadar geldi, dosyalarına karşı taraftan ne kadar geldi','Finans','YAYINDA','BETA',NOW())
ON CONFLICT ("id") DO NOTHING;

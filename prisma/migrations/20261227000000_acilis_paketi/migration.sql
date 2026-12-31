-- Açılış paketi ve Masraf Regülasyonu (yalnız ekleme; mevcut veriye dokunmaz)
CREATE TABLE "acilis_partileri" (
  "id" TEXT NOT NULL,
  "dosyaId" TEXT NOT NULL,
  "durum" TEXT NOT NULL DEFAULT 'AKTIF',
  "takipMiktari" DECIMAL(14,2),
  "satirlar" JSONB NOT NULL,
  "surum" INTEGER NOT NULL DEFAULT 0,
  "kullaniciId" TEXT NOT NULL,
  "izler" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "acilis_partileri_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "acilis_partileri_dosyaId_idx" ON "acilis_partileri"("dosyaId");
-- Bir dosyada aynı anda tek aktif paket (çift tıklama mükerrer masraf yazmasın).
CREATE UNIQUE INDEX "acilis_partileri_tek_aktif" ON "acilis_partileri"("dosyaId") WHERE "durum" = 'AKTIF';
ALTER TABLE "acilis_partileri" ADD CONSTRAINT "acilis_partileri_dosyaId_fkey" FOREIGN KEY ("dosyaId") REFERENCES "dava_dosyalari"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "gelistirmeler" ("id","baslik","aciklama","modul","akis","olgunluk","guncellemeTarihi") VALUES
('gel-acilis-paketi','Açılış paketi ve Masraf Regülasyonu','İcra takibi açılış masrafları tek seferde işlenir; e-tebligattan artan posta parası ayrı düzeltme satırıyla müvekkil lehine kaydedilir, geri alınabilir','Finans','YAYINDA','BETA',NOW())
ON CONFLICT ("id") DO NOTHING;

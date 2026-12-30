-- Tahsilat Tablosu hücre düzeltmeleri (yalnız ekleme; mevcut veriye dokunmaz)
CREATE TABLE "tahsilat_satir_duzeltmeleri" (
  "id" TEXT NOT NULL,
  "kayitId" TEXT NOT NULL,
  "liste" TEXT NOT NULL DEFAULT 'GENEL',
  "donem" TEXT,
  "sheetId" TEXT,
  "sayfa" TEXT,
  "kimlik" JSONB,
  "alanlar" JSONB NOT NULL DEFAULT '{}',
  "gecmis" JSONB NOT NULL DEFAULT '[]',
  "kaldirilma" TIMESTAMP(3),
  "olusturanAdi" TEXT,
  "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "guncelleme" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "tahsilat_satir_duzeltmeleri_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "tahsilat_satir_duzeltmeleri_kayitId_key" ON "tahsilat_satir_duzeltmeleri"("kayitId");
CREATE INDEX "tahsilat_satir_duzeltmeleri_sheetId_idx" ON "tahsilat_satir_duzeltmeleri"("sheetId");

INSERT INTO "gelistirmeler" ("id","baslik","aciklama","modul","akis","olgunluk","guncellemeTarihi") VALUES
('gel-tahsilat-excel','Tahsilat Tablosu: Excel düzeni','Hücreye yazma, formül, kopyala yapıştır, süzme, gruplama, geri alma; üç düzen (Tam, Sade, Gruplu) kullanıcı seçimli. Düzeltmeler Google Sheets eşitlemesinde korunur.','Finans','TEST','BETA',NOW())
ON CONFLICT ("id") DO NOTHING;

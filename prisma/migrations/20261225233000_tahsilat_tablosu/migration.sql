-- Tahsilat Tablosu: Google Sheets listelerinin salt okunur kopyası (yeni tablolar; mevcut veriye dokunmaz).
-- CreateTable
CREATE TABLE IF NOT EXISTS "tahsilat_kaynaklari" (
    "id" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "tur" TEXT NOT NULL DEFAULT 'LISTE',
    "sheetId" TEXT NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "sayfalar" JSONB NOT NULL DEFAULT '{}',
    "sonEsitleme" TIMESTAMP(3),
    "sonHata" TEXT,
    "kilit" TIMESTAMP(3),
    "ekleyenAdi" TEXT NOT NULL,
    "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tahsilat_kaynaklari_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "tahsilat_tablo_satirlari" (
    "id" TEXT NOT NULL,
    "kaynakId" TEXT NOT NULL,
    "sayfa" TEXT NOT NULL,
    "satirNo" INTEGER NOT NULL,
    "donem" TEXT,
    "muvekkil" TEXT,
    "karsiTaraf" TEXT,
    "odeyen" TEXT,
    "dosyaNo" TEXT,
    "tutar" DECIMAL(14,2),
    "tarih" TIMESTAMP(3),
    "kanal" TEXT,
    "tur" TEXT,
    "objekt" TEXT,
    "cari" TEXT,
    "alanlar" JSONB NOT NULL,

    CONSTRAINT "tahsilat_tablo_satirlari_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "tahsilat_kaynaklari_sheetId_key" ON "tahsilat_kaynaklari"("sheetId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "tahsilat_tablo_satirlari_donem_idx" ON "tahsilat_tablo_satirlari"("donem");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "tahsilat_tablo_satirlari_kaynakId_sayfa_satirNo_key" ON "tahsilat_tablo_satirlari"("kaynakId", "sayfa", "satirNo");

-- AddForeignKey
ALTER TABLE "tahsilat_tablo_satirlari" ADD CONSTRAINT "tahsilat_tablo_satirlari_kaynakId_fkey" FOREIGN KEY ("kaynakId") REFERENCES "tahsilat_kaynaklari"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "gelistirmeler" ("id","baslik","aciklama","modul","akis","olgunluk","guncellemeTarihi") VALUES
('gel-tahsilat-tablosu','Tahsilat Tablosu (Sheets aktarımı)','Google Sheets''teki tahsilat ve sigorta listeleri Kokpit''e aktarılır; aynı satır iki kez girmez, hesaplara dokunmaz','Finans','YAYINDA','BETA',NOW())
ON CONFLICT ("id") DO NOTHING;

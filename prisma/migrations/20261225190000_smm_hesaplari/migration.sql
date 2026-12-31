-- SMM Hesapla: kaydedilen SMM hesapları (yeni tablo; mevcut veriye dokunmaz).
CREATE TABLE IF NOT EXISTS "smm_hesaplari" (
    "id" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "dosyaId" TEXT,
    "oranlar" JSONB NOT NULL,
    "kalemler" JSONB NOT NULL,
    "sonuc" JSONB NOT NULL,
    "not" TEXT,
    "arsivde" BOOLEAN NOT NULL DEFAULT false,
    "olusturanAd" TEXT,
    "guncelleyenAd" TEXT,
    "gecmis" JSONB NOT NULL DEFAULT '[]',
    "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "guncellemeTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "smm_hesaplari_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "smm_hesaplari_dosyaId_idx" ON "smm_hesaplari"("dosyaId");
CREATE INDEX IF NOT EXISTS "smm_hesaplari_arsivde_guncellemeTarihi_idx" ON "smm_hesaplari"("arsivde", "guncellemeTarihi");
DO $$ BEGIN
  ALTER TABLE "smm_hesaplari" ADD CONSTRAINT "smm_hesaplari_dosyaId_fkey" FOREIGN KEY ("dosyaId") REFERENCES "dava_dosyalari"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

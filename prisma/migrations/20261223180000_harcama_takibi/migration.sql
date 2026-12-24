ALTER TABLE "dosya_masraflari"
  ADD COLUMN "odemeTalebiId" TEXT,
  ADD COLUMN "istenmeTarihi" TIMESTAMP(3),
  ADD COLUMN "istenmeNotu" TEXT,
  ADD COLUMN "karsiTahsil" TEXT,
  ADD COLUMN "karsiTahsilTarihi" TIMESTAMP(3),
  ADD COLUMN "dekontBekleniyor" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "izler" TEXT[] DEFAULT ARRAY[]::TEXT[];

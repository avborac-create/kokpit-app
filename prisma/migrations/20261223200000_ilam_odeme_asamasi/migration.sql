ALTER TABLE "karsi_taraf_alacaklari"
  ADD COLUMN "odemeAsamasi" TEXT,
  ADD COLUMN "dekontUrl" TEXT,
  ADD COLUMN "dekontAd" TEXT,
  ADD COLUMN "dekontTur" TEXT,
  ADD COLUMN "izler" TEXT[] DEFAULT ARRAY[]::TEXT[];

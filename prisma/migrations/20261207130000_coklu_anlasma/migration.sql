-- Bir dosyada birden fazla ucret anlasmasi: konu, yuzdeye dayali bedel, iptal (geri alinabilir),
-- hesaba yazilan borcla bag ve son degistiren. Yalniz yeni, bos birakilabilir sutunlar.
ALTER TABLE "muvekkil_anlasmalari" ADD COLUMN "konu" TEXT;
ALTER TABLE "muvekkil_anlasmalari" ADD COLUMN "yuzde" DECIMAL(7,4);
ALTER TABLE "muvekkil_anlasmalari" ADD COLUMN "matrah" DECIMAL(16,2);
ALTER TABLE "muvekkil_anlasmalari" ADD COLUMN "borcHareketiId" TEXT;
ALTER TABLE "muvekkil_anlasmalari" ADD COLUMN "iptalTarihi" TIMESTAMP(3);
ALTER TABLE "muvekkil_anlasmalari" ADD COLUMN "kaydedenAdi" TEXT;

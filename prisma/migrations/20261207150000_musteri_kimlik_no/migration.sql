-- Muvekkil T.C. kimlik / vergi numarasi ve son girenin izi (yalniz yeni sutunlar)
ALTER TABLE "musteriler"
  ADD COLUMN "kimlikNo" TEXT,
  ADD COLUMN "kimlikNoIzi" TEXT;

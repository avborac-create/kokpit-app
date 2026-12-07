-- Tebligat: donus evraki, bila bilgisi, geri alinabilir silme ve degisiklik izi (yalniz yeni sutunlar)
ALTER TABLE "dosya_tebligatlari"
  ADD COLUMN "bilaTarihi" DATE,
  ADD COLUMN "bilaSebebi" TEXT,
  ADD COLUMN "evrakDondu" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "donusTarihi" DATE,
  ADD COLUMN "donusGorevId" TEXT,
  ADD COLUMN "silinmeTarihi" TIMESTAMP(3),
  ADD COLUMN "gecmis" JSONB NOT NULL DEFAULT '[]';

-- Yalniz ekleme: sunum sonrasi finans onayi ve kalem bazinda sorun / giris isareti.
ALTER TABLE "masraf_foyleri" ADD COLUMN IF NOT EXISTS "islemciId" TEXT;
ALTER TABLE "masraf_foyleri" ADD COLUMN IF NOT EXISTS "finansOnayZamani" TIMESTAMP(3);
ALTER TABLE "masraf_foyleri" ADD COLUMN IF NOT EXISTS "finansOnaylayan" TEXT;
ALTER TABLE "masraf_foyu_satirlari" ADD COLUMN IF NOT EXISTS "finansSorunu" TEXT;
ALTER TABLE "masraf_foyu_satirlari" ADD COLUMN IF NOT EXISTS "finansSorunEden" TEXT;
ALTER TABLE "masraf_foyu_satirlari" ADD COLUMN IF NOT EXISTS "islendiZamani" TIMESTAMP(3);
ALTER TABLE "masraf_foyu_satirlari" ADD COLUMN IF NOT EXISTS "islendiEden" TEXT;

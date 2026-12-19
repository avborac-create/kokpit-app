-- Hesap turu: hesap neyi yonetiyor? (ekleme; mevcut kayitlar silinmez/degismez, yalniz yeni alanlar doldurulur)
CREATE TYPE "CariTur" AS ENUM ('OZEL', 'BORCLANDIRICI', 'MUVEKKIL_VARLIGI');
ALTER TABLE "cari_hesaplar" ADD COLUMN "tur" "CariTur", ADD COLUMN "varlikTuru" TEXT, ADD COLUMN "turDegistiren" TEXT, ADD COLUMN "turDegisimi" TIMESTAMP(3);

-- Kullanicinin onayladigi esleme (kod bazli degil; bayraklara/adlara gore):
UPDATE "cari_hesaplar" SET "tur" = 'OZEL' WHERE "paraHesabiMi" = true;
UPDATE "cari_hesaplar" SET "tur" = 'MUVEKKIL_VARLIGI', "varlikTuru" = 'iade' WHERE "tur" IS NULL AND "iadeHesabiMi" = true;
UPDATE "cari_hesaplar" SET "tur" = 'MUVEKKIL_VARLIGI', "varlikTuru" = 'bloke' WHERE "tur" IS NULL AND "tutulanHesapMi" = true AND "grup" = 'ADLIYE' AND "no" = 302;
UPDATE "cari_hesaplar" SET "tur" = 'MUVEKKIL_VARLIGI', "varlikTuru" = 'bloke' WHERE "tur" IS NULL AND "eskiKod" = 'bloke_paralar';
UPDATE "cari_hesaplar" SET "tur" = 'MUVEKKIL_VARLIGI', "varlikTuru" = 'emanet' WHERE "tur" IS NULL AND "eskiKod" = 'emanet_hesabi';
UPDATE "cari_hesaplar" SET "tur" = 'MUVEKKIL_VARLIGI', "varlikTuru" = 'avans' WHERE "tur" IS NULL AND "grup" = 'MUVEKKIL' AND "ad" ILIKE '%avans%';
-- Tutulan (adliyede duran) diger hesaplar da muvekkil varligidir.
UPDATE "cari_hesaplar" SET "tur" = 'MUVEKKIL_VARLIGI', "varlikTuru" = 'bloke' WHERE "tur" IS NULL AND "tutulanHesapMi" = true;
UPDATE "cari_hesaplar" SET "tur" = 'BORCLANDIRICI' WHERE "tur" IS NULL;

-- Hakedis hesabi (yeni, kayitsiz): 110 bossa eklenir.
INSERT INTO "cari_hesaplar" ("id","no","ad","paraHesabiMi","masrafHesabiMi","grup","tutulanHesapMi","tur","varlikTuru")
SELECT 'cari-hesap-110', 110, 'Hakediş', false, false, 'MUVEKKIL', false, 'MUVEKKIL_VARLIGI', 'hakedis'
WHERE NOT EXISTS (SELECT 1 FROM "cari_hesaplar" WHERE "no" = 110);

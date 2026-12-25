-- Büro Gideri: yeni tablolar (mevcut veriye dokunmaz).
CREATE TABLE IF NOT EXISTS "buro_gider_kalemleri" (
    "id" TEXT NOT NULL,
    "grup" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "kanal" TEXT,
    "sira" INTEGER NOT NULL DEFAULT 0,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "buro_gider_kalemleri_pkey" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "buro_gider_kayitlari" (
    "id" TEXT NOT NULL,
    "kalemId" TEXT NOT NULL,
    "yil" INTEGER NOT NULL,
    "ay" INTEGER NOT NULL,
    "tutar" DECIMAL(14,2),
    "durum" TEXT NOT NULL DEFAULT 'GIRILDI',
    "aciklama" TEXT,
    "kaynak" TEXT NOT NULL DEFAULT 'ELLE',
    "kasaHareketiId" TEXT,
    "olusturanAdi" TEXT,
    "guncelleyenAdi" TEXT,
    "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "guncellemeTarihi" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "buro_gider_kayitlari_pkey" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "buro_gider_izleri" (
    "id" TEXT NOT NULL,
    "kayitId" TEXT NOT NULL,
    "islem" TEXT NOT NULL,
    "eskiTutar" DECIMAL(14,2),
    "yeniTutar" DECIMAL(14,2),
    "eskiDurum" TEXT,
    "yeniDurum" TEXT,
    "kimAdi" TEXT NOT NULL,
    "tarih" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "buro_gider_izleri_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "buro_gider_kalemleri_grup_ad_key" ON "buro_gider_kalemleri"("grup", "ad");
CREATE UNIQUE INDEX IF NOT EXISTS "buro_gider_kayitlari_kalemId_yil_ay_key" ON "buro_gider_kayitlari"("kalemId", "yil", "ay");
CREATE INDEX IF NOT EXISTS "buro_gider_kayitlari_yil_ay_idx" ON "buro_gider_kayitlari"("yil", "ay");
CREATE INDEX IF NOT EXISTS "buro_gider_izleri_kayitId_idx" ON "buro_gider_izleri"("kayitId");
ALTER TABLE "buro_gider_kayitlari" ADD CONSTRAINT "buro_gider_kayitlari_kalemId_fkey" FOREIGN KEY ("kalemId") REFERENCES "buro_gider_kalemleri"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "buro_gider_izleri" ADD CONSTRAINT "buro_gider_izleri_kayitId_fkey" FOREIGN KEY ("kayitId") REFERENCES "buro_gider_kayitlari"("id") ON DELETE CASCADE ON UPDATE CASCADE;

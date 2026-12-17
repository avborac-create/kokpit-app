-- Dosya kartı > Notlar sekmesi: bölümler, numaralı notlar/alt notlar, düzeltme izi (yalnız ekleme; mevcut veriye dokunmaz).
CREATE TABLE "dosya_not_bolumleri" (
    "id" TEXT NOT NULL,
    "davaDosyasiId" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "sira" INTEGER NOT NULL DEFAULT 0,
    "ozelKullaniciId" TEXT,
    "olusturanId" TEXT,
    "arsivTarihi" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "dosya_not_bolumleri_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "dosya_notlari" (
    "id" TEXT NOT NULL,
    "bolumId" TEXT NOT NULL,
    "ustNotId" TEXT,
    "metin" TEXT NOT NULL,
    "sira" INTEGER NOT NULL DEFAULT 0,
    "olusturanId" TEXT,
    "guncelleyenId" TEXT,
    "arsivTarihi" TIMESTAMP(3),
    "arsivleyenId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "dosya_notlari_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "dosya_not_surumleri" (
    "id" TEXT NOT NULL,
    "notId" TEXT NOT NULL,
    "metin" TEXT NOT NULL,
    "kimId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "dosya_not_surumleri_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "dosya_not_bolumleri_davaDosyasiId_sira_idx" ON "dosya_not_bolumleri"("davaDosyasiId", "sira");
CREATE INDEX "dosya_not_bolumleri_ozelKullaniciId_idx" ON "dosya_not_bolumleri"("ozelKullaniciId");
CREATE INDEX "dosya_notlari_bolumId_ustNotId_sira_idx" ON "dosya_notlari"("bolumId", "ustNotId", "sira");
CREATE INDEX "dosya_not_surumleri_notId_createdAt_idx" ON "dosya_not_surumleri"("notId", "createdAt");

ALTER TABLE "dosya_not_bolumleri" ADD CONSTRAINT "dosya_not_bolumleri_davaDosyasiId_fkey" FOREIGN KEY ("davaDosyasiId") REFERENCES "dava_dosyalari"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "dosya_notlari" ADD CONSTRAINT "dosya_notlari_bolumId_fkey" FOREIGN KEY ("bolumId") REFERENCES "dosya_not_bolumleri"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "dosya_notlari" ADD CONSTRAINT "dosya_notlari_ustNotId_fkey" FOREIGN KEY ("ustNotId") REFERENCES "dosya_notlari"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "dosya_not_surumleri" ADD CONSTRAINT "dosya_not_surumleri_notId_fkey" FOREIGN KEY ("notId") REFERENCES "dosya_notlari"("id") ON DELETE CASCADE ON UPDATE CASCADE;

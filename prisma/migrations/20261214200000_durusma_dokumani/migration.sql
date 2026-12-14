-- Durusma dokumani: dosya basina/durusma basina hazirlik dokumani, baslikli bolumler, surum gecmisi (yalniz ekleme).
CREATE TABLE "durusma_dokumanlari" (
    "id" TEXT NOT NULL,
    "davaDosyasiId" TEXT NOT NULL,
    "baslik" TEXT NOT NULL,
    "durusmaTarihi" TIMESTAMP(3),
    "olusturanId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "durusma_dokumanlari_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "durusma_dokumani_bolumleri" (
    "id" TEXT NOT NULL,
    "dokumanId" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "sabitTur" TEXT,
    "tur" TEXT NOT NULL DEFAULT 'SERBEST',
    "html" TEXT NOT NULL DEFAULT '',
    "veri" JSONB,
    "sira" INTEGER NOT NULL DEFAULT 0,
    "ozelKullaniciId" TEXT,
    "guncelleyenId" TEXT,
    "silinmeTarihi" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "durusma_dokumani_bolumleri_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "durusma_dokumani_surumleri" (
    "id" TEXT NOT NULL,
    "bolumId" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "html" TEXT NOT NULL,
    "veri" JSONB,
    "kimId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "durusma_dokumani_surumleri_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "durusma_dokumanlari_davaDosyasiId_idx" ON "durusma_dokumanlari"("davaDosyasiId");
CREATE INDEX "durusma_dokumani_bolumleri_dokumanId_sira_idx" ON "durusma_dokumani_bolumleri"("dokumanId", "sira");
CREATE INDEX "durusma_dokumani_bolumleri_ozelKullaniciId_idx" ON "durusma_dokumani_bolumleri"("ozelKullaniciId");
CREATE INDEX "durusma_dokumani_surumleri_bolumId_createdAt_idx" ON "durusma_dokumani_surumleri"("bolumId", "createdAt");

ALTER TABLE "durusma_dokumanlari" ADD CONSTRAINT "durusma_dokumanlari_davaDosyasiId_fkey" FOREIGN KEY ("davaDosyasiId") REFERENCES "dava_dosyalari"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "durusma_dokumani_bolumleri" ADD CONSTRAINT "durusma_dokumani_bolumleri_dokumanId_fkey" FOREIGN KEY ("dokumanId") REFERENCES "durusma_dokumanlari"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "durusma_dokumani_surumleri" ADD CONSTRAINT "durusma_dokumani_surumleri_bolumId_fkey" FOREIGN KEY ("bolumId") REFERENCES "durusma_dokumani_bolumleri"("id") ON DELETE CASCADE ON UPDATE CASCADE;

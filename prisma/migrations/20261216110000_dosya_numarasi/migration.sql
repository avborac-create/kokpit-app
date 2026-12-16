-- Yalnizca ekleme: mevcut tablo/veriye dokunmaz.
CREATE TABLE "dosya_numarasi" (
    "id" TEXT NOT NULL,
    "dosyaId" TEXT NOT NULL,
    "birimAdi" TEXT,
    "dosyaNo" TEXT NOT NULL,
    "sira" INTEGER NOT NULL DEFAULT 0,
    "ekleyenAd" TEXT,
    "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kaldirmaTarihi" TIMESTAMP(3),
    "kaldiranAd" TEXT,
    CONSTRAINT "dosya_numarasi_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "dosya_numarasi_dosyaId_idx" ON "dosya_numarasi"("dosyaId");
ALTER TABLE "dosya_numarasi" ADD CONSTRAINT "dosya_numarasi_dosyaId_fkey" FOREIGN KEY ("dosyaId") REFERENCES "dava_dosyalari"("id") ON DELETE CASCADE ON UPDATE CASCADE;

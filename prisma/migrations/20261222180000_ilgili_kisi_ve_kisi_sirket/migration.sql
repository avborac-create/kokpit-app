-- Yalniz ekleme: mevcut kayitlar etkilenmez (yeni nullable sutunlar + yeni tablo)
ALTER TABLE "musteriler" ADD COLUMN "bagliKisiId" TEXT, ADD COLUMN "bagliSifat" TEXT;
CREATE INDEX "musteriler_bagliKisiId_idx" ON "musteriler"("bagliKisiId");
ALTER TABLE "musteriler" ADD CONSTRAINT "musteriler_bagliKisiId_fkey" FOREIGN KEY ("bagliKisiId") REFERENCES "musteriler"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "dosya_ilgili_kisileri" (
    "id" TEXT NOT NULL,
    "dosyaId" TEXT NOT NULL,
    "musteriId" TEXT NOT NULL,
    "sifat" TEXT,
    "ekleyenId" TEXT,
    "kaldirmaTarihi" TIMESTAMP(3),
    "kaldiranId" TEXT,
    "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "dosya_ilgili_kisileri_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "dosya_ilgili_kisileri_dosyaId_idx" ON "dosya_ilgili_kisileri"("dosyaId");
CREATE INDEX "dosya_ilgili_kisileri_musteriId_idx" ON "dosya_ilgili_kisileri"("musteriId");
ALTER TABLE "dosya_ilgili_kisileri" ADD CONSTRAINT "dosya_ilgili_kisileri_dosyaId_fkey" FOREIGN KEY ("dosyaId") REFERENCES "dava_dosyalari"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "dosya_ilgili_kisileri" ADD CONSTRAINT "dosya_ilgili_kisileri_musteriId_fkey" FOREIGN KEY ("musteriId") REFERENCES "musteriler"("id") ON DELETE CASCADE ON UPDATE CASCADE;

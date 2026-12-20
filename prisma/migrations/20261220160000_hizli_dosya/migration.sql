-- Kisiye ozel Hizli Dosya (yildizlanan dosyalar). Yalniz ekleme; mevcut veriye dokunmaz.
CREATE TABLE "hizli_dosyalar" (
    "id" TEXT NOT NULL,
    "kullaniciId" TEXT NOT NULL,
    "dosyaId" TEXT NOT NULL,
    "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "hizli_dosyalar_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "hizli_dosyalar_kullaniciId_dosyaId_key" ON "hizli_dosyalar"("kullaniciId", "dosyaId");
CREATE INDEX "hizli_dosyalar_kullaniciId_olusturmaTarihi_idx" ON "hizli_dosyalar"("kullaniciId", "olusturmaTarihi");
ALTER TABLE "hizli_dosyalar" ADD CONSTRAINT "hizli_dosyalar_kullaniciId_fkey" FOREIGN KEY ("kullaniciId") REFERENCES "kullanicilar"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "hizli_dosyalar" ADD CONSTRAINT "hizli_dosyalar_dosyaId_fkey" FOREIGN KEY ("dosyaId") REFERENCES "dava_dosyalari"("id") ON DELETE CASCADE ON UPDATE CASCADE;

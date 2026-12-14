-- Uygulama ici gelistirme talepleri: oneri -> Gelistirmeler paneli baglantisi, geri cekme ve duzeltme izi.
ALTER TABLE "oneriler" ADD COLUMN "gelistirmeId" TEXT;
ALTER TABLE "oneriler" ADD COLUMN "geriCekildi" TIMESTAMP(3);
ALTER TABLE "oneriler" ADD COLUMN "duzenlendi" TIMESTAMP(3);
ALTER TABLE "oneriler" ADD COLUMN "eskiMetinler" JSONB NOT NULL DEFAULT '[]';
CREATE INDEX "oneriler_gelistirmeId_idx" ON "oneriler"("gelistirmeId");

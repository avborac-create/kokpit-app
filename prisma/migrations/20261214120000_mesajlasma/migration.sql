-- Mesajlasma: gorev yorumlarina @etiket/duzeltme/geri cekme izi, kisiden kisiye direkt mesaj.
ALTER TABLE "is_yorumlari" ADD COLUMN "etiketlenenler" TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE "is_yorumlari" ADD COLUMN "duzenlendi" TIMESTAMP(3);
ALTER TABLE "is_yorumlari" ADD COLUMN "geriCekildi" TIMESTAMP(3);
ALTER TABLE "is_yorumlari" ADD COLUMN "eskiMetinler" JSONB NOT NULL DEFAULT '[]';

CREATE TABLE "direkt_mesajlar" (
    "id" TEXT NOT NULL,
    "gonderenId" TEXT NOT NULL,
    "aliciId" TEXT NOT NULL,
    "metin" TEXT NOT NULL,
    "tarih" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "okunduTarihi" TIMESTAMP(3),
    "duzenlendi" TIMESTAMP(3),
    "geriCekildi" TIMESTAMP(3),
    "eskiMetinler" JSONB NOT NULL DEFAULT '[]',
    "gorevId" TEXT,
    CONSTRAINT "direkt_mesajlar_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "direkt_mesajlar_aliciId_okunduTarihi_idx" ON "direkt_mesajlar"("aliciId", "okunduTarihi");
CREATE INDEX "direkt_mesajlar_gonderenId_aliciId_tarih_idx" ON "direkt_mesajlar"("gonderenId", "aliciId", "tarih");
CREATE INDEX "direkt_mesajlar_aliciId_gonderenId_tarih_idx" ON "direkt_mesajlar"("aliciId", "gonderenId", "tarih");

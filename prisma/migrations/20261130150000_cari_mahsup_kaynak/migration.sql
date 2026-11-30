-- Mahsup/virman satirinin hangi gelen paradan ayrildigi (kismi mahsup takibi). Yalnizca ekleme; mevcut kayitlara dokunmaz.
ALTER TABLE "cari_hareketleri" ADD COLUMN "kaynakHareketId" TEXT;
CREATE INDEX "cari_hareketleri_kaynakHareketId_idx" ON "cari_hareketleri"("kaynakHareketId");

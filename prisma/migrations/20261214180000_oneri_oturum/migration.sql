-- Yerinde Oner: yonetici onerilerinde dogrudan Claude oturumu baslatma durumu.
ALTER TABLE "oneriler" ADD COLUMN "oturumDurumu" TEXT;
ALTER TABLE "oneriler" ADD COLUMN "oturumNotu" TEXT;

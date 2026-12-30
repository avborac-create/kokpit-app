-- Odeme talebi takibi: kimden istendi, kim istedi, hatirlatma tarihi. Yalniz ekleme (bos kalabilen sutunlar).
ALTER TABLE "odeme_talepleri" ADD COLUMN "istenenKisi" TEXT;
ALTER TABLE "odeme_talepleri" ADD COLUMN "isteyenId" TEXT;
ALTER TABLE "odeme_talepleri" ADD COLUMN "hatirlatmaTarihi" DATE;

-- Yalniz ekleme: mevcut kayitlar etkilenmez (varsayilan: teyit gerekmez)
ALTER TABLE "cari_hareketleri" ADD COLUMN "tarihTeyitGerekli" BOOLEAN NOT NULL DEFAULT false;

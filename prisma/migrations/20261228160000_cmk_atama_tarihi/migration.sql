-- CMK atama (SMS geliş) tarihi: yalnız ekleme, boş başlar; mevcut veriye dokunmaz
ALTER TABLE "cmk_dosya_ekleri" ADD COLUMN "atamaTarihi" TIMESTAMP(3);

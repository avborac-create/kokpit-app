-- Iddianameyi duzenleyen savcilik: yalniz yeni, bos (NULL) sutunlar eklenir; mevcut veriye dokunulmaz.
ALTER TABLE "dava_dosyalari" ADD COLUMN "iddianameSavciligi" TEXT;
ALTER TABLE "dava_dosyalari" ADD COLUMN "sorusturmaNo" TEXT;
ALTER TABLE "dava_dosyalari" ADD COLUMN "iddianameTarihi" TIMESTAMP(3);

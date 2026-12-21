-- Canli veritabaninda hizli_dosyalar tablosu "liste" sutunu olmadan olusmustu (ilk surum). Yalniz ekleme; veri silinmez/degismez.
-- Her adim tekrar calistirilabilir (IF NOT EXISTS / hata yutma).
DO $$ BEGIN
  CREATE TYPE "CantaListesi" AS ENUM ('HIZLI', 'SIK');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "hizli_dosyalar" ADD COLUMN IF NOT EXISTS "liste" "CantaListesi" NOT NULL DEFAULT 'HIZLI';
ALTER TABLE "hizli_dosyalar" ADD COLUMN IF NOT EXISTS "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Eski (liste'siz) tekil indeks varsa kaldir; ayni dosya iki listede de bulunabilsin.
DROP INDEX IF EXISTS "hizli_dosyalar_kullaniciId_dosyaId_key";
CREATE UNIQUE INDEX IF NOT EXISTS "hizli_dosyalar_kullaniciId_dosyaId_liste_key" ON "hizli_dosyalar"("kullaniciId", "dosyaId", "liste");
CREATE INDEX IF NOT EXISTS "hizli_dosyalar_kullaniciId_olusturmaTarihi_idx" ON "hizli_dosyalar"("kullaniciId", "olusturmaTarihi");

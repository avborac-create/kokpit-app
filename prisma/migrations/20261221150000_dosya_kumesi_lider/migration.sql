-- Yalniz ekleme: mevcut kayitlar etkilenmez (lider bos, ekonomi modu MUNFERIT)
CREATE TYPE "KumeEkonomiModu" AS ENUM ('MUNFERIT', 'KUME');

ALTER TABLE "uyusmazlik_gruplari" ADD COLUMN "liderDosyaId" TEXT;
ALTER TABLE "uyusmazlik_gruplari" ADD COLUMN "ekonomiModu" "KumeEkonomiModu" NOT NULL DEFAULT 'MUNFERIT';
CREATE INDEX "uyusmazlik_gruplari_liderDosyaId_idx" ON "uyusmazlik_gruplari"("liderDosyaId");
ALTER TABLE "uyusmazlik_gruplari" ADD CONSTRAINT "uyusmazlik_gruplari_liderDosyaId_fkey" FOREIGN KEY ("liderDosyaId") REFERENCES "dava_dosyalari"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "kume_lider_gecmisi" (
    "id" TEXT NOT NULL,
    "uyusmazlikGrubuId" TEXT NOT NULL,
    "eskiLiderId" TEXT,
    "yeniLiderId" TEXT,
    "kullaniciAdi" TEXT NOT NULL,
    "not" TEXT,
    "tarih" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "kume_lider_gecmisi_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "kume_lider_gecmisi_uyusmazlikGrubuId_idx" ON "kume_lider_gecmisi"("uyusmazlikGrubuId");
ALTER TABLE "kume_lider_gecmisi" ADD CONSTRAINT "kume_lider_gecmisi_uyusmazlikGrubuId_fkey" FOREIGN KEY ("uyusmazlikGrubuId") REFERENCES "uyusmazlik_gruplari"("id") ON DELETE CASCADE ON UPDATE CASCADE;

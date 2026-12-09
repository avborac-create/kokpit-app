-- Personel izin yonetimi (yalniz yeni tablolar ve bir bos birakilabilir sutun; mevcut veriye dokunmaz)
ALTER TABLE "kullanicilar" ADD COLUMN "iseGirisTarihi" DATE, ADD COLUMN "unvan" TEXT;

CREATE TABLE "izin_talepleri" (
  "id" TEXT NOT NULL,
  "kullaniciId" TEXT NOT NULL,
  "olusturanId" TEXT NOT NULL,
  "tur" TEXT NOT NULL,
  "baslangic" DATE NOT NULL,
  "bitis" DATE NOT NULL,
  "yarimGun" BOOLEAN NOT NULL DEFAULT false,
  "gunSayisi" DECIMAL(5,1) NOT NULL,
  "gerekce" TEXT,
  "vekilId" TEXT,
  "iletisim" TEXT,
  "durum" TEXT NOT NULL DEFAULT 'BEKLIYOR',
  "kararVerenId" TEXT,
  "kararTarihi" TIMESTAMP(3),
  "kararNotu" TEXT,
  "belgeAd" TEXT,
  "belgeTur" TEXT,
  "belgeIcerik" BYTEA,
  "belgeTarihi" TIMESTAMP(3),
  "belgeGoreviId" TEXT,
  "gecmis" JSONB NOT NULL DEFAULT '[]',
  "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "guncellemeTarihi" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "izin_talepleri_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "izin_talepleri_kullaniciId_durum_idx" ON "izin_talepleri"("kullaniciId", "durum");
CREATE INDEX "izin_talepleri_durum_idx" ON "izin_talepleri"("durum");
CREATE INDEX "izin_talepleri_baslangic_idx" ON "izin_talepleri"("baslangic");

CREATE TABLE "izin_hak_duzeltmeleri" (
  "id" TEXT NOT NULL,
  "kullaniciId" TEXT NOT NULL,
  "gun" DECIMAL(5,1) NOT NULL,
  "aciklama" TEXT NOT NULL,
  "olusturanId" TEXT NOT NULL,
  "iptalEdildi" BOOLEAN NOT NULL DEFAULT false,
  "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "izin_hak_duzeltmeleri_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "izin_hak_duzeltmeleri_kullaniciId_idx" ON "izin_hak_duzeltmeleri"("kullaniciId");

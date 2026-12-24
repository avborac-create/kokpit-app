-- Muvekkil Odeme Talebi (dosyadan bagimsiz para isteme). Yalniz ekleme; mevcut tablolara ve veriye dokunmaz.
CREATE TABLE "odeme_talepleri" (
    "id" TEXT NOT NULL,
    "no" SERIAL NOT NULL,
    "musteriId" TEXT NOT NULL,
    "talepTarihi" DATE NOT NULL,
    "karsiTaraf" TEXT,
    "konu" TEXT,
    "hesapMetni" TEXT,
    "durum" TEXT NOT NULL DEFAULT 'TASLAK',
    "gonderimTarihi" DATE,
    "gonderimYolu" TEXT,
    "hatirlatmaGun" INTEGER,
    "geldiTarihi" DATE,
    "geldiBanka" TEXT,
    "iptalNedeni" TEXT,
    "olusturanId" TEXT,
    "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "guncellemeTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "odeme_talepleri_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "odeme_talepleri_no_key" ON "odeme_talepleri"("no");
CREATE INDEX "odeme_talepleri_musteriId_idx" ON "odeme_talepleri"("musteriId");
CREATE INDEX "odeme_talepleri_durum_idx" ON "odeme_talepleri"("durum");
ALTER TABLE "odeme_talepleri" ADD CONSTRAINT "odeme_talepleri_musteriId_fkey" FOREIGN KEY ("musteriId") REFERENCES "musteriler"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "odeme_talebi_kalemleri" (
    "id" TEXT NOT NULL,
    "talepId" TEXT NOT NULL,
    "sira" INTEGER NOT NULL DEFAULT 0,
    "dosyaTuru" TEXT NOT NULL,
    "masrafCesidi" TEXT NOT NULL,
    "dosyaNo" TEXT,
    "iadeVar" BOOLEAN NOT NULL DEFAULT false,
    "tutar" DECIMAL(14,2) NOT NULL,
    CONSTRAINT "odeme_talebi_kalemleri_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "odeme_talebi_kalemleri_talepId_idx" ON "odeme_talebi_kalemleri"("talepId");
ALTER TABLE "odeme_talebi_kalemleri" ADD CONSTRAINT "odeme_talebi_kalemleri_talepId_fkey" FOREIGN KEY ("talepId") REFERENCES "odeme_talepleri"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "odeme_talebi_izleri" (
    "id" TEXT NOT NULL,
    "talepId" TEXT NOT NULL,
    "tarih" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "kim" TEXT NOT NULL,
    "ozet" TEXT NOT NULL,
    CONSTRAINT "odeme_talebi_izleri_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "odeme_talebi_izleri_talepId_idx" ON "odeme_talebi_izleri"("talepId");
ALTER TABLE "odeme_talebi_izleri" ADD CONSTRAINT "odeme_talebi_izleri_talepId_fkey" FOREIGN KEY ("talepId") REFERENCES "odeme_talepleri"("id") ON DELETE CASCADE ON UPDATE CASCADE;

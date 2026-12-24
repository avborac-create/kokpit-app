-- Masraf Foyu Teslimi + Avans Defteri: yalniz yeni tablolar; mevcut veriye dokunmaz.
CREATE TABLE "masraf_avanslari" (
  "id" TEXT NOT NULL,
  "kisiId" TEXT,
  "kisiAdi" TEXT NOT NULL,
  "tur" TEXT NOT NULL DEFAULT 'AVANS',
  "tarih" TIMESTAMP(3) NOT NULL,
  "tutar" DECIMAL(14,2) NOT NULL,
  "aciklama" TEXT,
  "iptalZamani" TIMESTAMP(3),
  "iptalEden" TEXT,
  "iz" JSONB NOT NULL DEFAULT '[]',
  "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "masraf_avanslari_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "masraf_avanslari_kisiId_tarih_idx" ON "masraf_avanslari"("kisiId","tarih");

CREATE TABLE "masraf_foyleri" (
  "id" TEXT NOT NULL,
  "kisiId" TEXT,
  "kisiAdi" TEXT NOT NULL,
  "donem" TEXT NOT NULL,
  "etiket" TEXT,
  "durum" TEXT NOT NULL DEFAULT 'TASLAK',
  "teslimTarihi" TIMESTAMP(3),
  "teslimAlan" TEXT,
  "teslimBaglanti" TEXT,
  "teslimAvans" DECIMAL(14,2),
  "teslimOnceki" DECIMAL(14,2),
  "teslimBakiye" DECIMAL(14,2),
  "notMetni" TEXT,
  "iz" JSONB NOT NULL DEFAULT '[]',
  "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "guncellemeTarihi" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "masraf_foyleri_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "masraf_foyleri_kisiId_donem_idx" ON "masraf_foyleri"("kisiId","donem");

CREATE TABLE "masraf_foyu_satirlari" (
  "id" TEXT NOT NULL,
  "foyId" TEXT NOT NULL,
  "tarih" TIMESTAMP(3),
  "aciklama" TEXT NOT NULL,
  "tutar" DECIMAL(14,2) NOT NULL,
  "siklik" TEXT,
  "isTuru" TEXT,
  "dokum" JSONB NOT NULL DEFAULT '[]',
  "isKonusu" TEXT,
  "muvekkil" TEXT,
  "karsiTaraf" TEXT,
  "dosyaBilgisi" TEXT,
  "teyitGerekli" BOOLEAN NOT NULL DEFAULT false,
  "iptalZamani" TIMESTAMP(3),
  "iptalEden" TEXT,
  "iz" JSONB NOT NULL DEFAULT '[]',
  "sira" INTEGER NOT NULL DEFAULT 0,
  "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "masraf_foyu_satirlari_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "masraf_foyu_satirlari_foyId_idx" ON "masraf_foyu_satirlari"("foyId");
ALTER TABLE "masraf_foyu_satirlari" ADD CONSTRAINT "masraf_foyu_satirlari_foyId_fkey" FOREIGN KEY ("foyId") REFERENCES "masraf_foyleri"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "gelistirmeler" ("id","baslik","aciklama","modul","akis","olgunluk","guncellemeTarihi") VALUES
('gel-masraf-foyu-teslimi','Masraf Föyü Teslimi','Aylık harcama föyü + ayrı Avans Defteri; teslimde güncel avans otomatik hesaplanır, teslimi geri alma','Araçlar','YAPILIYOR','PROTOTIP',NOW())
ON CONFLICT ("id") DO NOTHING;

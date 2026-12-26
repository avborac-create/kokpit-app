-- Tahsilat Yönetimi: banka listesi yüklemeleri ve taslak satırlar (yeni tablolar; mevcut veriye dokunmaz).
-- CreateTable
CREATE TABLE IF NOT EXISTS "banka_yuklemeleri" (
    "id" TEXT NOT NULL,
    "dosyaAdi" TEXT NOT NULL,
    "hesapId" TEXT NOT NULL,
    "imza" TEXT NOT NULL,
    "esleme" JSONB NOT NULL,
    "satirSayisi" INTEGER NOT NULL,
    "tekrarSayisi" INTEGER NOT NULL DEFAULT 0,
    "cikanSayisi" INTEGER NOT NULL DEFAULT 0,
    "ilkTarih" TIMESTAMP(3),
    "sonTarih" TIMESTAMP(3),
    "kullaniciId" TEXT NOT NULL,
    "kullaniciAdi" TEXT NOT NULL,
    "durum" TEXT NOT NULL DEFAULT 'AKTIF',
    "geriAlan" TEXT,
    "geriAlmaTarihi" TIMESTAMP(3),
    "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "banka_yuklemeleri_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "banka_satirlari" (
    "id" TEXT NOT NULL,
    "yuklemeId" TEXT,
    "hesapId" TEXT NOT NULL,
    "iz" TEXT NOT NULL,
    "tarih" TIMESTAMP(3) NOT NULL,
    "saat" TEXT,
    "tutar" DECIMAL(14,2) NOT NULL,
    "gonderen" TEXT,
    "aciklama" TEXT,
    "referans" TEXT,
    "tur" TEXT,
    "durum" TEXT NOT NULL DEFAULT 'TASLAK',
    "dosyaId" TEXT,
    "gelenOdemeId" TEXT,
    "kayitAcildi" BOOLEAN NOT NULL DEFAULT false,
    "mevcutKayit" TEXT,
    "objekt" TEXT NOT NULL DEFAULT 'GEREKMEZ',
    "gecmis" JSONB NOT NULL DEFAULT '[]',
    "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "banka_satirlari_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "banka_yuklemeleri_olusturmaTarihi_idx" ON "banka_yuklemeleri"("olusturmaTarihi");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "banka_yuklemeleri_imza_idx" ON "banka_yuklemeleri"("imza");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "banka_satirlari_iz_key" ON "banka_satirlari"("iz");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "banka_satirlari_mevcutKayit_key" ON "banka_satirlari"("mevcutKayit");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "banka_satirlari_durum_idx" ON "banka_satirlari"("durum");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "banka_satirlari_objekt_idx" ON "banka_satirlari"("objekt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "banka_satirlari_yuklemeId_idx" ON "banka_satirlari"("yuklemeId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "banka_satirlari_gelenOdemeId_idx" ON "banka_satirlari"("gelenOdemeId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "banka_satirlari_tarih_idx" ON "banka_satirlari"("tarih");

INSERT INTO "gelistirmeler" ("id","baslik","aciklama","modul","akis","olgunluk","guncellemeTarihi") VALUES
('gel-tahsilat-yonetimi','Tahsilat Yönetimi (Faz 1)','Banka listesi yüklenir, gelen paralar taslak tabloya düşer; dosyaya ya da Para Havuzu''na işlenir, Objekt''e girilecekler izlenir, her adım geri alınabilir','Finans','YAYINDA','BETA',NOW())
ON CONFLICT ("id") DO NOTHING;

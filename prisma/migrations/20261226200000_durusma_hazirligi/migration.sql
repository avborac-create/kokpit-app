-- Yalniz ekleme: Durusma Listesi hazirlik bilgisi ve degisiklik izi.
CREATE TABLE "durusma_hazirliklari" (
    "id" TEXT NOT NULL,
    "anahtar" TEXT NOT NULL,
    "gun" DATE NOT NULL,
    "katilim" TEXT,
    "katilanId" TEXT,
    "katilanDis" TEXT,
    "sekil" TEXT,
    "dilekce" TEXT,
    "dilekceSunuldu" BOOLEAN NOT NULL DEFAULT false,
    "notlar" TEXT,
    "guncelleyenId" TEXT,
    "guncellemeTarihi" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "durusma_hazirliklari_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "durusma_hazirliklari_anahtar_gun_key" ON "durusma_hazirliklari"("anahtar", "gun");
CREATE INDEX "durusma_hazirliklari_gun_idx" ON "durusma_hazirliklari"("gun");

CREATE TABLE "durusma_hazirlik_izleri" (
    "id" TEXT NOT NULL,
    "anahtar" TEXT NOT NULL,
    "gun" DATE NOT NULL,
    "kullaniciId" TEXT,
    "onceki" JSONB NOT NULL,
    "sonraki" JSONB NOT NULL,
    "geriAlindi" BOOLEAN NOT NULL DEFAULT false,
    "tarih" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "durusma_hazirlik_izleri_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "durusma_hazirlik_izleri_anahtar_gun_idx" ON "durusma_hazirlik_izleri"("anahtar", "gun");

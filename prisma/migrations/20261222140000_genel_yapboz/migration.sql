-- Yalniz ekleme: mevcut kayitlar etkilenmez (dosya karti Genel ekrani yapboz paneller/alanlar)
CREATE TYPE "AlanZorunlulugu" AS ENUM ('ISTEGE_BAGLI', 'ENGELLER', 'GOREV');

CREATE TABLE "genel_panel_tanimlari" (
    "id" TEXT NOT NULL,
    "dosyaTuruKodu" TEXT,
    "ad" TEXT NOT NULL,
    "sira" INTEGER NOT NULL DEFAULT 0,
    "gizli" BOOLEAN NOT NULL DEFAULT false,
    "olusturan" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "genel_panel_tanimlari_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "genel_panel_tanimlari_dosyaTuruKodu_idx" ON "genel_panel_tanimlari"("dosyaTuruKodu");

CREATE TABLE "genel_alan_tanimlari" (
    "id" TEXT NOT NULL,
    "panelId" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "veriTuru" TEXT NOT NULL DEFAULT 'metin',
    "zorunluluk" "AlanZorunlulugu" NOT NULL DEFAULT 'ISTEGE_BAGLI',
    "sira" INTEGER NOT NULL DEFAULT 0,
    "gizli" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "genel_alan_tanimlari_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "genel_alan_tanimlari_panelId_idx" ON "genel_alan_tanimlari"("panelId");
ALTER TABLE "genel_alan_tanimlari" ADD CONSTRAINT "genel_alan_tanimlari_panelId_fkey" FOREIGN KEY ("panelId") REFERENCES "genel_panel_tanimlari"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "genel_alan_degerleri" (
    "id" TEXT NOT NULL,
    "alanId" TEXT NOT NULL,
    "dosyaId" TEXT NOT NULL,
    "deger" TEXT NOT NULL,
    "guncelleyen" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "genel_alan_degerleri_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "genel_alan_degerleri_alanId_dosyaId_key" ON "genel_alan_degerleri"("alanId", "dosyaId");
CREATE INDEX "genel_alan_degerleri_dosyaId_idx" ON "genel_alan_degerleri"("dosyaId");
ALTER TABLE "genel_alan_degerleri" ADD CONSTRAINT "genel_alan_degerleri_alanId_fkey" FOREIGN KEY ("alanId") REFERENCES "genel_alan_tanimlari"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "genel_alan_degerleri" ADD CONSTRAINT "genel_alan_degerleri_dosyaId_fkey" FOREIGN KEY ("dosyaId") REFERENCES "dava_dosyalari"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "genel_duzen_izi" (
    "id" TEXT NOT NULL,
    "islem" TEXT NOT NULL,
    "nesne" TEXT NOT NULL,
    "onceki" TEXT,
    "yeni" TEXT,
    "kullaniciAdi" TEXT NOT NULL,
    "tarih" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "genel_duzen_izi_pkey" PRIMARY KEY ("id")
);

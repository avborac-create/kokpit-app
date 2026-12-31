-- Sol menu kisisel duzeni ve yonetici varsayilani (yalniz yeni tablo; mevcut veriye dokunmaz).
CREATE TABLE "menu_kisisel_duzenleri" (
    "anahtar" TEXT NOT NULL,
    "duzen" TEXT NOT NULL,
    "guncelleyenId" TEXT,
    "guncellemeTarihi" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "menu_kisisel_duzenleri_pkey" PRIMARY KEY ("anahtar")
);

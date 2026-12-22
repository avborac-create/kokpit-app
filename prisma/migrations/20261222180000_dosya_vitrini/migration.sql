-- Yalniz ekleme: mevcut kayitlar etkilenmez (dosya vitrini: buro standardi + kisisel tercih)
CREATE TABLE "vitrin_tercihleri" (
    "id" TEXT NOT NULL,
    "kapsam" TEXT NOT NULL,
    "anahtarlar" TEXT NOT NULL,
    "guncelleyen" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "vitrin_tercihleri_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "vitrin_tercihleri_kapsam_key" ON "vitrin_tercihleri"("kapsam");

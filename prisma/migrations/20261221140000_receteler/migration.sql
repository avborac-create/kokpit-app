-- Yalniz ekleme: yeni tablolar, mevcut veriye dokunmaz
CREATE TABLE "receteler" (
    "id" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "sablonMu" BOOLEAN NOT NULL DEFAULT false,
    "dosyaId" TEXT,
    "kaynakSablonId" TEXT,
    "arsivde" BOOLEAN NOT NULL DEFAULT false,
    "olusturanId" TEXT,
    "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "guncellemeTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "receteler_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "recete_maddeleri" (
    "id" TEXT NOT NULL,
    "receteId" TEXT NOT NULL,
    "ustId" TEXT,
    "metin" TEXT NOT NULL,
    "sira" INTEGER NOT NULL DEFAULT 0,
    "tamam" BOOLEAN NOT NULL DEFAULT false,
    "uygulanmaz" BOOLEAN NOT NULL DEFAULT false,
    "not" TEXT,
    "isaretleyenAd" TEXT,
    "isaretTarihi" TIMESTAMP(3),
    CONSTRAINT "recete_maddeleri_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "receteler_dosyaId_idx" ON "receteler"("dosyaId");
CREATE INDEX "receteler_sablonMu_arsivde_idx" ON "receteler"("sablonMu", "arsivde");
CREATE INDEX "recete_maddeleri_receteId_sira_idx" ON "recete_maddeleri"("receteId", "sira");

ALTER TABLE "receteler" ADD CONSTRAINT "receteler_dosyaId_fkey" FOREIGN KEY ("dosyaId") REFERENCES "dava_dosyalari"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "recete_maddeleri" ADD CONSTRAINT "recete_maddeleri_receteId_fkey" FOREIGN KEY ("receteId") REFERENCES "receteler"("id") ON DELETE CASCADE ON UPDATE CASCADE;

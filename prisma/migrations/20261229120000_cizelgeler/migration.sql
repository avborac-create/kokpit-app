-- Çizelgeler aracı (yalnız ekleme; mevcut veriye dokunmaz)
CREATE TABLE "cizelgeler" (
  "id" TEXT NOT NULL,
  "ad" TEXT NOT NULL,
  "baslangic" DATE NOT NULL,
  "gunSayisi" INTEGER NOT NULL DEFAULT 5,
  "satirlar" JSONB NOT NULL DEFAULT '[]',
  "arsivde" BOOLEAN NOT NULL DEFAULT false,
  "olusturanId" TEXT,
  "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "guncellemeTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cizelgeler_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "cizelgeler_arsivde_baslangic_idx" ON "cizelgeler"("arsivde","baslangic");

CREATE TABLE "cizelge_hucreleri" (
  "id" TEXT NOT NULL,
  "cizelgeId" TEXT NOT NULL,
  "satirId" TEXT NOT NULL,
  "gun" INTEGER NOT NULL,
  "deger" TEXT NOT NULL,
  "isaretleyenAd" TEXT,
  "isaretTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cizelge_hucreleri_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "cizelge_hucreleri_cizelgeId_satirId_gun_key" ON "cizelge_hucreleri"("cizelgeId","satirId","gun");
ALTER TABLE "cizelge_hucreleri" ADD CONSTRAINT "cizelge_hucreleri_cizelgeId_fkey" FOREIGN KEY ("cizelgeId") REFERENCES "cizelgeler"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "gelistirmeler" ("id","baslik","aciklama","modul","akis","olgunluk","guncellemeTarihi") VALUES
('gel-cizelgeler','Çizelgeler aracı','Araçlar altında haftalık sorumlu çizelgeleri (ör. ofis kedisi kum temizliği); yatay A4 yazdırma, geri alınabilir işaret, arşive alma','Araçlar','TEST','PROTOTIP',NOW())
ON CONFLICT ("id") DO NOTHING;

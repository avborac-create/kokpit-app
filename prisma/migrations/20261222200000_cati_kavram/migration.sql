-- Yalniz ekleme: iki yeni tablo, mevcut kayitlara dokunulmaz
CREATE TABLE "cati_kavramlar" (
    "id" TEXT NOT NULL,
    "ad" TEXT NOT NULL,
    "olusturanId" TEXT,
    "guncelleyenId" TEXT,
    "guncellemeTarihi" TIMESTAMP(3),
    "kaldirmaTarihi" TIMESTAMP(3),
    "kaldiranId" TEXT,
    "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cati_kavramlar_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "cati_kavram_uyeleri" (
    "id" TEXT NOT NULL,
    "catiId" TEXT NOT NULL,
    "musteriId" TEXT NOT NULL,
    "ekleyenId" TEXT,
    "kaldirmaTarihi" TIMESTAMP(3),
    "kaldiranId" TEXT,
    "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "cati_kavram_uyeleri_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "cati_kavram_uyeleri_catiId_musteriId_key" ON "cati_kavram_uyeleri"("catiId", "musteriId");
CREATE INDEX "cati_kavram_uyeleri_musteriId_idx" ON "cati_kavram_uyeleri"("musteriId");
ALTER TABLE "cati_kavram_uyeleri" ADD CONSTRAINT "cati_kavram_uyeleri_catiId_fkey" FOREIGN KEY ("catiId") REFERENCES "cati_kavramlar"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "cati_kavram_uyeleri" ADD CONSTRAINT "cati_kavram_uyeleri_musteriId_fkey" FOREIGN KEY ("musteriId") REFERENCES "musteriler"("id") ON DELETE CASCADE ON UPDATE CASCADE;

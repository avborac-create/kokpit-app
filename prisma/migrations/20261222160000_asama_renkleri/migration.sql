-- Yalniz ekleme: mevcut kayitlar etkilenmez (asama/durum cizgisi renkleri, buro standardi)
CREATE TABLE "asama_renkleri" (
    "id" TEXT NOT NULL,
    "kod" TEXT NOT NULL,
    "renk" TEXT NOT NULL,
    "guncelleyen" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "asama_renkleri_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "asama_renkleri_kod_key" ON "asama_renkleri"("kod");

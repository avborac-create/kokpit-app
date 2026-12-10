CREATE TABLE "bordrolar" (
    "id" TEXT NOT NULL,
    "donem" TEXT NOT NULL,
    "dosyaAd" TEXT NOT NULL,
    "dosyaTur" TEXT NOT NULL,
    "icerik" BYTEA NOT NULL,
    "yukleyenId" TEXT NOT NULL,
    "kaldirildi" BOOLEAN NOT NULL DEFAULT false,
    "gecmis" JSONB NOT NULL DEFAULT '[]',
    "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "bordrolar_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "bordrolar_donem_idx" ON "bordrolar"("donem");

-- Yalniz ekleme: yeni tablo, mevcut kayitlara dokunulmaz
CREATE TABLE "otopilot_partileri" (
    "id" TEXT NOT NULL,
    "kullaniciId" TEXT NOT NULL,
    "kullaniciAdi" TEXT NOT NULL,
    "dosyaAdi" TEXT,
    "ozet" TEXT NOT NULL,
    "kayitlar" JSONB NOT NULL,
    "durum" TEXT NOT NULL DEFAULT 'UYGULANDI',
    "geriAlmaNotu" TEXT,
    "geriAlmaTarihi" TIMESTAMP(3),
    "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "otopilot_partileri_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "otopilot_partileri_olusturmaTarihi_idx" ON "otopilot_partileri"("olusturmaTarihi");

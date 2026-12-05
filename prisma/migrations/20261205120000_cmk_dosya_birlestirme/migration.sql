-- CMK dosyalari artik diger yargi dosyalariyla ayni tabloda (dava_dosyalari, tur=cmk_dosyasi).
-- GUVENLI TASIMA: eski cmk_dosyalari satirlari SILINMEZ/DEGISTIRILMEZ; yeni kayit eski kimlikle acilir
-- (ayni adres/yer imi/takvim baglantisi calismaya devam eder); islem tekrar calistirilsa cift kayit uretmez.

-- 1) CMK'ya ozgu ek bilgiler (ek modul) tablosu
CREATE TABLE "cmk_dosya_ekleri" (
    "davaDosyasiId" TEXT NOT NULL,
    "kaynakCmkId" TEXT,
    "muvekkilAdi" TEXT,
    "telefon" TEXT,
    "tckn" TEXT,
    "smsGonderilebilirMi" BOOLEAN NOT NULL DEFAULT false,
    "cmkGorevlendirmeVarMi" BOOLEAN NOT NULL DEFAULT true,
    "cmkDurumu" "cmk_dosya_durumu" NOT NULL DEFAULT 'AKTIF',
    "hukum" TEXT,
    "cezaMiktari" TEXT,
    "notlar" TEXT,
    "nufusNotu" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "cmk_dosya_ekleri_pkey" PRIMARY KEY ("davaDosyasiId")
);
CREATE UNIQUE INDEX "cmk_dosya_ekleri_kaynakCmkId_key" ON "cmk_dosya_ekleri"("kaynakCmkId");
ALTER TABLE "cmk_dosya_ekleri" ADD CONSTRAINT "cmk_dosya_ekleri_davaDosyasiId_fkey"
  FOREIGN KEY ("davaDosyasiId") REFERENCES "dava_dosyalari"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 2) Nufus kisileri: dava dosyasina da baglanabilsin
ALTER TABLE "cmk_nufus_kisileri" ALTER COLUMN "cmkDosyasiId" DROP NOT NULL;
ALTER TABLE "cmk_nufus_kisileri" ADD COLUMN "davaDosyasiId" TEXT;
CREATE INDEX "cmk_nufus_kisileri_davaDosyasiId_idx" ON "cmk_nufus_kisileri"("davaDosyasiId");
ALTER TABLE "cmk_nufus_kisileri" ADD CONSTRAINT "cmk_nufus_kisileri_davaDosyasiId_fkey"
  FOREIGN KEY ("davaDosyasiId") REFERENCES "dava_dosyalari"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 3) Veri tasima (yalniz CMK kaydi varsa; bos veritabaninda hicbir sey yapmaz)
DO $$
DECLARE
  tur_id TEXT; kol_id TEXT; acik_id TEXT; kapali_id TEXT; tur_liste TEXT; r RECORD;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "cmk_dosyalari") THEN RETURN; END IF;

  SELECT id INTO tur_liste FROM "secenek_listeleri" WHERE anahtar = 'dosya_turu';
  IF tur_liste IS NULL THEN RAISE EXCEPTION 'dosya_turu listesi yok; CMK tasimasi yapilamadi'; END IF;
  SELECT id INTO tur_id FROM "secenek_degerleri" WHERE "listeId" = tur_liste AND kod = 'cmk_dosyasi';
  IF tur_id IS NULL THEN
    tur_id := 'cmktur' || substr(md5(random()::text), 1, 18);
    INSERT INTO "secenek_degerleri" (id, "listeId", kod, etiket, "siraNo", "aktifMi")
    VALUES (tur_id, tur_liste, 'cmk_dosyasi', 'CMK Dosyası', 50, true);
  END IF;

  SELECT d.id INTO kol_id FROM "secenek_degerleri" d JOIN "secenek_listeleri" l ON l.id = d."listeId" WHERE l.anahtar = 'yargi_kolu' AND d.kod = 'ceza';
  SELECT d.id INTO acik_id FROM "secenek_degerleri" d JOIN "secenek_listeleri" l ON l.id = d."listeId" WHERE l.anahtar = 'dava_dosyasi_durumu' AND d.kod = 'acik';
  SELECT d.id INTO kapali_id FROM "secenek_degerleri" d JOIN "secenek_listeleri" l ON l.id = d."listeId" WHERE l.anahtar = 'dava_dosyasi_durumu' AND d.kod = 'kapali';
  IF acik_id IS NULL OR kapali_id IS NULL THEN RAISE EXCEPTION 'dava_dosyasi_durumu degerleri yok; CMK tasimasi yapilamadi'; END IF;

  FOR r IN SELECT * FROM "cmk_dosyalari" c WHERE NOT EXISTS (SELECT 1 FROM "cmk_dosya_ekleri" e WHERE e."kaynakCmkId" = c.id) LOOP
    -- Yeni dosya eski kimlikle acilir: eski baglantilar/yer imleri/takvim kayitlari ayni dosyayi gosterir.
    INSERT INTO "dava_dosyalari" (id, "dosyaNo", "birimAdi", konu, "davaKonusu", "turId", "yargiKoluId", "durusmaTarihi",
        "sonrakiKontrolTarihi", "durumId", "durumKoduId", "acilisTarihi", "kapanisTarihi", "olusturmaTarihi", "guncellemeTarihi")
    VALUES (r.id, r."dosyaNo", r.birim, r.suc, r.suc, tur_id, kol_id, r."durusmaTarihi", r."sonrakiKontrolTarihi",
        CASE WHEN r."dosyaDurumu" = 'KAPANDI' THEN kapali_id ELSE acik_id END,
        (SELECT d.id FROM "secenek_degerleri" d WHERE d."listeId" = (SELECT id FROM "secenek_listeleri" WHERE anahtar = 'dosya_durum_kodu')
           AND d.kod = CASE r."dosyaDurumu"
             WHEN 'AKTIF' THEN 'derdest' WHEN 'DURUSMASI_BEKLENIYOR' THEN 'derdest' WHEN 'DERDEST' THEN 'derdest'
             WHEN 'KARAR_VERILDI' THEN 'karara_cikmis' WHEN 'ISTINAF_BASVURUSU' THEN 'istinafta'
             WHEN 'TEMYIZ' THEN 'yargitayda' WHEN 'KESINLESTI' THEN 'kesinlesme_serhi' ELSE NULL END),
        r."createdAt", CASE WHEN r."dosyaDurumu" = 'KAPANDI' THEN r."updatedAt" ELSE NULL END, r."createdAt", r."updatedAt")
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO "cmk_dosya_ekleri" ("davaDosyasiId", "kaynakCmkId", "muvekkilAdi", telefon, tckn, "smsGonderilebilirMi",
        "cmkGorevlendirmeVarMi", "cmkDurumu", hukum, "cezaMiktari", notlar, "nufusNotu", "createdAt", "updatedAt")
    VALUES (r.id, r.id, r."adSoyad", r.telefon, r.tckn, r."smsGonderilebilirMi", r."cmkGorevlendirmeVarMi", r."dosyaDurumu",
        r.hukum, r."cezaMiktari", r.notlar, r."nufusNotu", r."createdAt", r."updatedAt");

    IF r."musteriId" IS NOT NULL THEN
      INSERT INTO "dosya_muvekkilleri" (id, "dosyaId", "musteriId") VALUES ('cmkmv' || substr(md5(r.id), 1, 20), r.id, r."musteriId")
      ON CONFLICT ("dosyaId", "musteriId") DO NOTHING;
    END IF;
  END LOOP;

  -- Bagli kayitlar yeni dosyaya da baglanir (eski baglanti korunur = geri donus mumkun).
  UPDATE "cmk_evraklari" SET "davaDosyasiId" = "cmkDosyasiId"
    WHERE "cmkDosyasiId" IS NOT NULL AND "davaDosyasiId" IS NULL AND EXISTS (SELECT 1 FROM "dava_dosyalari" d WHERE d.id = "cmkDosyasiId");
  UPDATE "cmk_nufus_kisileri" SET "davaDosyasiId" = "cmkDosyasiId"
    WHERE "cmkDosyasiId" IS NOT NULL AND "davaDosyasiId" IS NULL AND EXISTS (SELECT 1 FROM "dava_dosyalari" d WHERE d.id = "cmkDosyasiId");
  UPDATE "takvim_ogeleri" SET "davaDosyasiId" = "cmkDosyasiId"
    WHERE "cmkDosyasiId" IS NOT NULL AND "davaDosyasiId" IS NULL AND EXISTS (SELECT 1 FROM "dava_dosyalari" d WHERE d.id = "cmkDosyasiId");
END $$;

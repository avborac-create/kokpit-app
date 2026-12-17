-- CMK dosya durumu: kapali enum yerine duzenlenebilir Secenek Listesi.
-- Geri donus guvencesi: eski enum sutunu (cmkDurumu) SILINMEZ, kayitlar degismez; yalniz yeni bir sutun eklenir ve doldurulur.

-- AlterTable
ALTER TABLE "cmk_dosya_ekleri" ADD COLUMN "cmkDurumId" TEXT;

-- CreateIndex
CREATE INDEX "cmk_dosya_ekleri_cmkDurumId_idx" ON "cmk_dosya_ekleri"("cmkDurumId");

-- AddForeignKey
ALTER TABLE "cmk_dosya_ekleri" ADD CONSTRAINT "cmk_dosya_ekleri_cmkDurumId_fkey" FOREIGN KEY ("cmkDurumId") REFERENCES "secenek_degerleri"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Liste (yonetici CMK Dosyalari ekranindan yerinde duzenler)
INSERT INTO "secenek_listeleri" ("id","anahtar","ad")
VALUES ('liste-cmk-dosya-durumu', 'cmk_dosya_durumu', 'CMK Dosya Durumu')
ON CONFLICT ("anahtar") DO NOTHING;

-- Kodlar eski enum adlarinin kucuk harfli halidir (kayitli deger ayni kalir); yalniz "Durusmasi Bekleniyor" ekran etiketi degisir.
INSERT INTO "secenek_degerleri" ("id","listeId","kod","etiket","siraNo","aktifMi")
SELECT v."id", l."id", v."kod", v."etiket", v."siraNo", true
FROM (VALUES
  ('cmkdurum-aktif',                'aktif',                'Aktif',                    0),
  ('cmkdurum-durusmasi-bekleniyor', 'durusmasi_bekleniyor', 'Duruşmalar Devam Ediyor',  1),
  ('cmkdurum-istinaf-basvurusu',    'istinaf_basvurusu',    'İstinaf Başvurusu',        2),
  ('cmkdurum-temyiz',               'temyiz',               'Temyiz',                   3),
  ('cmkdurum-derdest',              'derdest',              'Derdest',                  4),
  ('cmkdurum-karar-verildi',        'karar_verildi',        'Karar Verildi',            5),
  ('cmkdurum-kesinlesti',           'kesinlesti',           'Kesinleşti',               6),
  ('cmkdurum-kapandi',              'kapandi',              'Kapandı',                  7)
) AS v("id","kod","etiket","siraNo")
JOIN "secenek_listeleri" l ON l."anahtar" = 'cmk_dosya_durumu'
ON CONFLICT ("listeId","kod") DO NOTHING;

-- Mevcut CMK ekleri: enum -> liste degeri
UPDATE "cmk_dosya_ekleri" e
SET "cmkDurumId" = d."id"
FROM "secenek_degerleri" d
JOIN "secenek_listeleri" l ON l."id" = d."listeId" AND l."anahtar" = 'cmk_dosya_durumu'
WHERE d."kod" = lower(e."cmkDurumu"::text) AND e."cmkDurumId" IS NULL;

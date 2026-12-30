CREATE TABLE "masraf_devirleri" (
  "id" TEXT NOT NULL,
  "kisiId" TEXT NOT NULL,
  "donem" TEXT NOT NULL,
  "tutar" DECIMAL(14,2) NOT NULL,
  "iz" JSONB NOT NULL DEFAULT '[]',
  "olusturmaTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "guncellemeTarihi" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "masraf_devirleri_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "masraf_devirleri_kisiId_donem_key" ON "masraf_devirleri"("kisiId", "donem");

-- Kullanici talimati (30.12.2026): Drive masraf foyundeki (Aralik 2026 sayfasi) "Devreden avans -1.479 TL" esas alinir.
-- Yalniz ekleme yapar; ekrandan duzeltilebilir.
INSERT INTO "masraf_devirleri" ("id", "kisiId", "donem", "tutar", "iz")
SELECT 'devir-drive-2026-12', "kisiId", '2026-12', -1479,
  jsonb_build_array(jsonb_build_object('t', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'kim', 'Drive aktarımı', 'ozet', 'Devreden avans Drive masraf föyünün Aralık 2026 sayfasından alındı: -1479'))
FROM "masraf_foyleri"
WHERE "donem" = '2026-12' AND "kisiAdi" = 'Bora Çolakoğlu' AND "kisiId" IS NOT NULL
ORDER BY "olusturmaTarihi" LIMIT 1
ON CONFLICT DO NOTHING;

-- Yalniz ekleme: yeni tablo + "Yabanci" musteri tipi (varsa dokunmaz). Mevcut kayitlar etkilenmez.
CREATE TABLE "musteri_yabanci_bilgileri" (
    "id" TEXT NOT NULL,
    "musteriId" TEXT NOT NULL,
    "kizlikSoyadi" TEXT,
    "yabanciKimlikNo" TEXT,
    "dogumTarihi" TEXT,
    "uyruk" TEXT,
    "pasaportSahsiNo" TEXT,
    "pasaportNo" TEXT,
    "pasaportDuzenleme" TEXT,
    "pasaportGecerlilik" TEXT,
    "babaAdi" TEXT,
    "anaAdi" TEXT,
    "medeniHal" TEXT,
    "esTcVatandasi" TEXT,
    "basvuruNo" TEXT,
    "turkiyeAdresi" TEXT,
    "cepTelefonu" TEXT,
    "onceki" TEXT,
    "guncelleyen" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "musteri_yabanci_bilgileri_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "musteri_yabanci_bilgileri_musteriId_key" ON "musteri_yabanci_bilgileri"("musteriId");
ALTER TABLE "musteri_yabanci_bilgileri" ADD CONSTRAINT "musteri_yabanci_bilgileri_musteriId_fkey" FOREIGN KEY ("musteriId") REFERENCES "musteriler"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "secenek_degerleri" ("id", "listeId", "kod", "etiket", "siraNo", "aktifMi", "olusturmaTarihi")
SELECT 'yabanci_' || md5(l."id"), l."id", 'yabanci', 'Yabancı', 99, true, CURRENT_TIMESTAMP
FROM "secenek_listeleri" l
WHERE l."anahtar" = 'musteri_tipi'
  AND NOT EXISTS (SELECT 1 FROM "secenek_degerleri" d WHERE d."listeId" = l."id" AND d."kod" = 'yabanci');

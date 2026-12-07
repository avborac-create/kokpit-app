-- Anlasmaya odeme kanali (yalniz yeni sutun)
ALTER TABLE "muvekkil_anlasmalari" ADD COLUMN "odemeKanaliId" TEXT;
ALTER TABLE "muvekkil_anlasmalari" ADD CONSTRAINT "muvekkil_anlasmalari_odemeKanaliId_fkey" FOREIGN KEY ("odemeKanaliId") REFERENCES "secenek_degerleri"("id") ON DELETE SET NULL ON UPDATE CASCADE;

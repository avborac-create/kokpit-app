// Betikler icin ortak veritabani istemcisi: uygulamadaki "Ahmet Simsek" metin duzenini
// (src/core/db/metin-duzeni.ts) betiklerden yazilan kayitlara da uygular.
// Kullanim: dosyayi .mts yap, `npx tsx scripts/x.mts` ile calistir ve
//   import { prisma } from "./_istemci.mjs";
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { metinDuzeniUzantisi } from "../src/core/db/metin-duzeni";

export const prisma = new PrismaClient().$extends(metinDuzeniUzantisi);

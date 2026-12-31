import { Prisma } from "@prisma/client";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { ADINA_COOKIE_ADI, OTURUM_COOKIE_ADI, oturumTokeniDogrula } from "@/core/auth/session";

// Pilot (gölge) kayıtlar, kimliği "pilot-" ile başlayan dosya/müvekkil ve bunlara bağlı her şeydir.
// Yalnız büro sahibinin kendi hesapları görür (23 Ara 2026 kullanıcı isteği); diğer herkesten, "kullanıcı
// gözüyle çalış" modundan ve oturumsuz işlerden okuma sırasında süzülür. Veriye dokunulmaz.
const ON_EK = "pilot-";
const SAHIP_EPOSTASI = "av.bora.c@gmail.com";

// Model -> süzülecek alanlar: dosya/müvekkil kimliği ve onlara işaret eden sütunlar.
const ALANLAR = new Map(
  Prisma.dmmf.datamodel.models.map((model) => {
    const bagli = new Set(["dosyaId", "davaDosyasiId", "musteriId"]);
    for (const f of model.fields) {
      if (f.type === "DavaDosyasi" || f.type === "Musteri") f.relationFromFields?.forEach((a) => bagli.add(a));
    }
    const alanlar = model.fields
      .filter((f) => f.kind === "scalar" && f.type === "String" && !f.isList)
      .filter((f) => bagli.has(f.name) || (f.isId && (model.name === "DavaDosyasi" || model.name === "Musteri")))
      .map((f) => ({ ad: f.name, zorunlu: f.isRequired }));
    return [model.name, alanlar] as const;
  }),
);

const OKUMALAR = new Set(["findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany", "count", "aggregate", "groupBy"]);

async function pilotuGorebilirMi(): Promise<boolean> {
  try {
    const kavanoz = await cookies();
    if (kavanoz.get(ADINA_COOKIE_ADI)?.value) return false;
    const oturum = await oturumTokeniDogrula(kavanoz.get(OTURUM_COOKIE_ADI)?.value);
    if (!oturum) return false;
    const sahipler = [SAHIP_EPOSTASI, ...(process.env.OZEL_HESAP_EPOSTALARI ?? "").split(",")];
    return sahipler.map((e) => e.trim().toLowerCase()).includes(oturum.eposta.trim().toLowerCase());
  } catch (hata) {
    unstable_rethrow(hata);
    // İstek bağlamı yok (derleme, önbellek, zamanlanmış iş): güvenli taraf, gizle.
    return false;
  }
}

const MODELLER = new Map(Prisma.dmmf.datamodel.models.map((m) => [m.name, m]));

type Sorgu = Record<string, unknown> & { where?: { AND?: unknown }; include?: Record<string, unknown>; select?: Record<string, unknown> };

function kosullar(model: string) {
  return (ALANLAR.get(model as Prisma.ModelName) ?? []).map(({ ad, zorunlu }) => {
    const disinda = { [ad]: { not: { startsWith: ON_EK } } };
    // Boş bırakılabilen sütunda boş kayıtlar elenmesin.
    return zorunlu ? disinda : { OR: [{ [ad]: null }, disinda] };
  });
}

function whereEkle(where: Sorgu["where"], ek: object[]) {
  if (!ek.length) return where;
  const onceki = where?.AND === undefined ? [] : [where.AND].flat();
  return { ...where, AND: [...onceki, ...ek] };
}

// İç içe listeler (ör. karşı tarafın dosyaları) ve sayaçlar da süzülür.
function iliskileriSuz(model: string, a: Sorgu): Sorgu {
  const sonuc = { ...a };
  for (const anahtar of ["include", "select"] as const) {
    const secim = a[anahtar];
    if (!secim) continue;
    const yeni: Record<string, unknown> = { ...secim };
    for (const [ad, deger] of Object.entries(secim)) {
      if (!deger) continue;
      if (ad === "_count") {
        const sayilan = (deger as Sorgu).select;
        if (!sayilan) continue;
        yeni._count = {
          select: Object.fromEntries(
            Object.entries(sayilan).map(([iliski, v]) => {
              const hedef = MODELLER.get(model)?.fields.find((f) => f.name === iliski)?.type ?? "";
              const ek = kosullar(hedef);
              if (!v || !ek.length) return [iliski, v];
              return [iliski, { where: whereEkle((v as Sorgu).where, ek) }];
            }),
          ),
        };
        continue;
      }
      const alan = MODELLER.get(model)?.fields.find((f) => f.name === ad && f.kind === "object");
      if (!alan) continue;
      const alt = iliskileriSuz(alan.type, deger === true ? {} : (deger as Sorgu));
      if (alan.isList) {
        const where = whereEkle(alt.where, kosullar(alan.type));
        if (where) alt.where = where;
      }
      yeni[ad] = alt;
    }
    sonuc[anahtar] = yeni;
  }
  return sonuc;
}

export const pilotGizlilikUzantisi = Prisma.defineExtension({
  name: "pilot-gizlilik",
  query: {
    $allModels: {
      async $allOperations({ model, operation, args, query }) {
        if (!OKUMALAR.has(operation) || (await pilotuGorebilirMi())) return query(args);
        const a = iliskileriSuz(model, (args ?? {}) as Sorgu);
        const where = whereEkle(a.where, kosullar(model));
        return query((where ? { ...a, where } : a) as typeof args);
      },
    },
  },
});

import Link from "next/link";
import type { silebilirMi } from "@/core/auth/yetki";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { prisma } from "@/core/db/prisma";
import { KisiSekmeleri } from "./kisi-sekmeleri";
import { Yazi } from "@/core/yazi-duzenleme/yazi-baglami";

type Kullanan = { kullaniciId: string; adSoyad: string; rol: Parameters<typeof silebilirMi>[0] };

// Ekranin iskeleti: kisi sekmeleri, altinda "Harcama girisi" / "Masraf avansi girisi".
export async function Kabuk({ k, kisiId, sekme, harcamaYolu, avansGorur, children }: { k: Kullanan; kisiId: string; sekme: "harcama" | "avans"; harcamaYolu: string; avansGorur: boolean; children: React.ReactNode }) {
  // Yoneticiler herkesin sekmesini gorur; digerleri yalniz kendisininkini.
  const yonetici = await ekonomiDuzenleyebilirMi();
  const [personel, foylu, avansli] = await Promise.all([
    prisma.kullanici.findMany({ where: { aktifMi: true }, select: { id: true, adSoyad: true }, orderBy: { adSoyad: "asc" } }),
    yonetici ? prisma.masrafFoyu.findMany({ distinct: ["kisiId"], select: { kisiId: true } }) : [],
    yonetici ? prisma.masrafAvansi.findMany({ distinct: ["kisiId"], select: { kisiId: true } }) : [],
  ]);
  const gorunen = new Set([k.kullaniciId, kisiId, ...[...foylu, ...avansli].map((x) => x.kisiId)]);
  const hepsi = personel.map((x) => ({ id: x.id, ad: x.adSoyad }));
  const kisiler = hepsi.filter((x) => gorunen.has(x.id)).sort((a, b) => Number(b.id === k.kullaniciId) - Number(a.id === k.kullaniciId));
  // Chrome sekmesi: secili sekme altindaki panelle ayni renkte birlesik durur, pasifler koyu gri.
  const alt = (acik: boolean) => `flex-1 rounded-t-xl px-2 py-2 text-center text-sm ${acik ? "bg-white/10 font-semibold text-white" : "bg-black/30 text-white/55 hover:text-white"}`;
  return (
    <div className="pt-3">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <h1 className="text-xl font-semibold tracking-tight text-white"><Yazi k="masraf.baslik" v="Masraf Föyü" /></h1>
        <Link href="/kokpit/masraf-foyu?tum=1" className="whitespace-nowrap text-xs text-white/50 underline hover:text-white"><Yazi k="masraf.eski" v="Eski föyler" /></Link>
      </div>
      <KisiSekmeleri kisiler={kisiler} acikId={kisiId} digerleri={yonetici ? hepsi.filter((x) => !gorunen.has(x.id)) : []} benimId={k.kullaniciId} benimAd={k.adSoyad} />
      <div className="rounded-xl bg-white/10 p-2 sm:p-3">
        {avansGorur && (
          <div className="flex gap-0.5 px-1">
            <Link href={harcamaYolu} aria-current={sekme === "harcama" ? "page" : undefined} className={alt(sekme === "harcama")}>Harcama girişi</Link>
            <Link href={`/kokpit/masraf-foyu/avanslar?kisi=${kisiId}`} aria-current={sekme === "avans" ? "page" : undefined} className={alt(sekme === "avans")}>Masraf avansı girişi</Link>
          </div>
        )}
        <div className={avansGorur ? "rounded-xl bg-white/10 p-2" : ""}>{children}</div>
      </div>
    </div>
  );
}

import Link from "next/link";
import { prisma } from "@/core/db/prisma";

const para = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const tarihYaz = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", year: "numeric", timeZone: "Europe/Istanbul" });

// Para Trafigi defterinin hemen altinda: ekip uyesinin girdigi, "Tahsilat Teyidi" bekleyen paralar.
// Soluk gorunur; toplama ve bakiyeye KATILMAZ (gercek cari kayit teyitle olusur).
export async function BekleyenTahsilatlar({ dosyaId }: { dosyaId: string }) {
  const kayitlar = await prisma.gelenOdemeKaydi.findMany({
    where: { dosyaId, durum: "TEYIT_BEKLIYOR" },
    orderBy: { tarih: "asc" },
    select: { id: true, tarih: true, tutar: true, odeyenAdi: true, aciklama: true, incelemeyeAlanId: true },
  });
  if (kayitlar.length === 0) return null;
  const toplam = kayitlar.reduce((t, x) => t + Number(x.tutar), 0);
  return (
    <div className="mt-2 rounded-xl border border-dashed border-[#f2b04c]/40 bg-[#f2b04c]/[0.04] p-2">
      <p className="mb-1 px-1 text-xs text-[#f2b04c]">
        ⏳ Tahsilat Teyidi bekleyen {para.format(toplam)} ({kayitlar.length} kayıt) — yukarıdaki toplam ve bakiyeye <b>katılmaz</b>.{" "}
        <Link href="/kokpit/hizli-veri-girisi/para-trafigi" className="underline">Kayıtları gör</Link>
      </p>
      <table className="w-full text-left text-sm">
        <tbody>
          {kayitlar.map((x) => (
            <tr key={x.id} className="border-t border-white/[0.06] italic opacity-55">
              <td className="whitespace-nowrap px-2 py-1">{tarihYaz.format(x.tarih)}</td>
              <td className="px-2 py-1">
                {x.aciklama || "Gelen ödeme"}
                {x.odeyenAdi ? ` — ${x.odeyenAdi}` : ""}
                <span className="ml-2 rounded-full border border-[#f2b04c]/50 px-2 text-[11px] not-italic text-[#f2b04c]">
                  {x.incelemeyeAlanId ? "İnceleniyor" : "Teyit bekliyor"}
                </span>
              </td>
              <td className="whitespace-nowrap px-2 py-1 text-right tabular-nums">+{para.format(Number(x.tutar))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

import { prisma } from "@/core/db/prisma";
import { turBildirimiGonder } from "./tur-bildirimi";

// Günlük sabah hatırlatması (mevcut para-hatirlatma cron çağrısından, 09:00 Türkiye saati; ek cron tanımı gerekmez): Büro Takvimi'nde kendisine
// atanmış, tamamlanmamış bugünün işleri/toplantıları ve yarının duruşma/toplantıları için tek bildirim.
// Kullanıcı Bildirimler sayfasından "takvim-hatirlatma" türünü kapatabilir. Kayıtları değiştirmez.
function istanbulBugunu(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export async function takvimHatirlatmasiGonder(): Promise<number> {
  const bugun = istanbulBugunu();
  const bugunTarihi = new Date(`${bugun}T00:00:00Z`);
  const yarinTarihi = new Date(bugunTarihi.getTime() + 86_400_000);

  const kayitlar = await prisma.takvimOgesi.findMany({
    where: {
      sorumluId: { not: null },
      tamamlandiMi: false,
      OR: [{ tarih: bugunTarihi }, { tarih: yarinTarihi, tur: { in: ["DURUSMA", "TOPLANTI"] } }],
    },
    orderBy: [{ tarih: "asc" }, { saat: "asc" }],
    select: { sorumluId: true, baslik: true, saat: true, tarih: true },
  });

  const kisiye = new Map<string, typeof kayitlar>();
  for (const k of kayitlar) if (k.sorumluId) kisiye.set(k.sorumluId, [...(kisiye.get(k.sorumluId) ?? []), k]);

  for (const [kime, liste] of kisiye) {
    const bugunku = liste.filter((k) => k.tarih.getTime() === bugunTarihi.getTime());
    const yarinki = liste.filter((k) => k.tarih.getTime() === yarinTarihi.getTime());
    const satir = (k: (typeof liste)[number]) => `${k.saat ? k.saat + " " : ""}${k.baslik}`;
    const parcalar: string[] = [];
    if (bugunku.length) parcalar.push(`Bugün: ${bugunku.slice(0, 3).map(satir).join("; ")}${bugunku.length > 3 ? ` (+${bugunku.length - 3})` : ""}`);
    if (yarinki.length) parcalar.push(`Yarın: ${yarinki.slice(0, 2).map(satir).join("; ")}${yarinki.length > 2 ? ` (+${yarinki.length - 2})` : ""}`);
    await turBildirimiGonder([kime], "takvim-hatirlatma", {
      baslik: bugunku.length ? `Bugün ${bugunku.length} işiniz var` : `Yarın ${yarinki.length} kaydınız var`,
      metin: parcalar.join(" · "),
      url: "/kokpit/takvim",
      etiket: `takvim-hatirlatma-${kime}`,
    });
  }
  return kisiye.size;
}

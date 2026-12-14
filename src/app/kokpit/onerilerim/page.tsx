import { redirect } from "next/navigation";
import { prisma } from "@/core/db/prisma";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { AKISLAR } from "../gelistirmeler/sabitler";
import { OnerimSatiri, type OnerimKarti } from "./onerim-satiri";

export default async function OnerilerimSayfasi() {
  const k = await mevcutKullanici();
  if (!k) redirect("/giris");

  const oneriler = await prisma.oneri.findMany({ where: { kullaniciId: k.kullaniciId }, orderBy: { olusturmaTarihi: "desc" } });
  const gIdler = oneriler.map((o) => o.gelistirmeId).filter((x): x is string => !!x);
  const gelistirmeler = gIdler.length ? await prisma.gelistirme.findMany({ where: { id: { in: gIdler } }, select: { id: true, akis: true } }) : [];

  const kartlar: OnerimKarti[] = oneriler.map((o) => {
    const g = gelistirmeler.find((x) => x.id === o.gelistirmeId);
    const akis = g ? AKISLAR.find((a) => a.k === g.akis) : undefined;
    return {
      id: o.id,
      metin: o.metin,
      sayfaYolu: o.sayfaYolu,
      tarih: o.olusturmaTarihi.toISOString(),
      geriCekildi: !!o.geriCekildi,
      duzenlendi: !!o.duzenlendi,
      durum: o.geriCekildi ? "Geri çekildi" : g ? `Geliştirme: ${akis?.ad ?? g.akis}` : o.islendiMi ? "İşlendi" : "Yöneticiye iletildi",
      kilitli: !!o.gelistirmeId,
    };
  });

  return (
    <div className="pt-3">
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-white">Önerilerim</h1>
      <p className="mb-5 text-sm text-white/50">
        Sayfalardaki “Öneri Yolla” düğmesiyle ilettiğiniz istekler ve durumları. Yöneticiye ulaşana kadar düzeltebilir ya da geri çekebilirsiniz.
      </p>
      {kartlar.length === 0 ? (
        <div className="glass rounded-2xl p-6 text-center text-sm text-white/40">Henüz öneri göndermediniz.</div>
      ) : (
        <div className="flex flex-col gap-3">
          {kartlar.map((o) => (
            <OnerimSatiri key={o.id} o={o} />
          ))}
        </div>
      )}
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { masrafDokumu, odemeTalebiGruplari, odemeTalebiVarsayilanlari } from "@/modules/dava-dosyasi/lib/odeme-talebi";
import { ParaTalebiKarti } from "@/modules/dava-dosyasi/components/ekonomi/para-talebi-karti";
import { kullanilmisBankalar, paraTalebiVerileri } from "@/modules/dava-dosyasi/lib/hesap-ozeti-sorgu";
import { prisma } from "@/core/db/prisma";
import { OdemeTalebiFormu } from "@/modules/dava-dosyasi/components/ekonomi/odeme-talebi-formu";
import { odemeAyariGetir } from "@/modules/dava-dosyasi/lib/odeme-ayari-actions";
import { ekonomiDuzenleyebilirMi } from "@/core/auth/finans-yetki";
import { telefonErisimDurumu } from "@/modules/musteri/lib/telefon-erisimi";

export default async function OdemeTalebiSayfasi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [varsayilan, dokum] = await Promise.all([odemeTalebiVarsayilanlari(id), masrafDokumu(id)]);
  if (!varsayilan.musteriAdi) notFound();
  const gruplar = await odemeTalebiGruplari(id, varsayilan.satirlar);
  const [iletisim, erisim] = await Promise.all([
    prisma.musteri.findUnique({ where: { id }, select: { eposta: true, telefon: true, adSoyadUnvan: true, telefonlar: { select: { telefon: true, telefonTipi: true, aidiyet: true } } } }),
    telefonErisimDurumu(id),
  ]);
  // WhatsApp numarasi: eski alan bossa rehberdeki muvekkile ait cep (baskasina ait numara secilmez; erisim kurali gecerli).
  const rehberCebi = erisim.gorebilir
    ? iletisim?.telefonlar.find((t) => t.telefonTipi === "CEP" && (!t.aidiyet || t.aidiyet.toLocaleUpperCase("tr") === iletisim.adSoyadUnvan.toLocaleUpperCase("tr")))?.telefon
    : undefined;
  const [talepler, bankalar] = await Promise.all([paraTalebiVerileri({ musteriId: id, NOT: { sonuc: "VAZGECILDI" } }), kullanilmisBankalar()]);
  const [odemeAyari, hesapDuzenleyebilir] = await Promise.all([odemeAyariGetir(), ekonomiDuzenleyebilirMi()]);
  const acikTalepler = talepler.filter((t) => !t.geldiMi || !t.geldiTarihi || !t.bankaHesabi);

  return (
    <div className="max-w-4xl pt-3">
      <Link
        href={`/kokpit/finans/musteri-iliskileri/${id}/cari-hesap`}
        className="text-sm text-[#6db8ff] hover:underline"
      >
        ‹ {varsayilan.musteriAdi} — Müvekkil Ekonomisi
      </Link>
      <h1 className="mb-1 mt-1 text-2xl font-semibold tracking-tight text-white">Müvekkil Hesap Özeti</h1>
      <p className="mb-4 text-sm text-white/45">
        Müvekkile gönderilecek, ne için ne kadar ödenmesi gerektiğini sade bir dille anlatan A4 belge.
      </p>
      {acikTalepler.length > 0 && (
        <div className="mb-6 space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-white/65">Müvekkilden istenen paralar</h2>
          {acikTalepler.map((t) => (
            <ParaTalebiKarti key={t.id} veri={t} bankalar={bankalar} />
          ))}
        </div>
      )}
      <OdemeTalebiFormu
        musteriId={id}
        baslangicAyari={odemeAyari}
        hesapDuzenleyebilir={hesapDuzenleyebilir}
        musteriAdi={varsayilan.musteriAdi}
        musteriEposta={iletisim?.eposta ?? ""}
        musteriTelefon={iletisim?.telefon || rehberCebi || ""}
        baslangicSatirlari={varsayilan.satirlar}
        gruplar={gruplar}
        dokum={dokum.map((m) => ({ dosyaId: m.dosyaId ?? "", tutar: m.tutar }))}
      />
    </div>
  );
}

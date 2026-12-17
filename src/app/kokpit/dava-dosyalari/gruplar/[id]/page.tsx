import Link from "next/link";
import { dosyaDurumSinifi } from "@/modules/dava-dosyasi/lib/durum-rengi";
import { kokpitNoGoster } from "@/modules/dava-dosyasi/lib/kokpit-no";
import { notFound } from "next/navigation";
import {
  uyusmazlikGrubuGetir,
  uyusmazlikGrubuCariHesapOzeti,
  kumeDokumSatirlari,
  dosyaCariHesapOzeti,
} from "@/modules/dava-dosyasi/lib/queries";
import { CariHesapOzeti } from "@/modules/dava-dosyasi/components/cari-hesap-ozeti";
import { GrupDosyaKirilimi } from "@/modules/dava-dosyasi/components/grup-dosya-kirilimi";
import { DokumTablosu } from "@/modules/dava-dosyasi/components/dokum-tablosu";

export default async function UyusmazlikGrubuSayfasi({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [grup, ozet, dokum] = await Promise.all([
    uyusmazlikGrubuGetir(id),
    uyusmazlikGrubuCariHesapOzeti(id),
    kumeDokumSatirlari(id),
  ]);
  if (!grup) notFound();
  const kirilim = await Promise.all(
    grup.dosyalar.map(async (d) => ({
      id: d.id,
      etiket: kokpitNoGoster(d),
      konu: d.konu,
      ozet: await dosyaCariHesapOzeti(d.id),
    })),
  );

  return (
    <div className="pt-3">
      <Link
        href={`/kokpit/musteriler/${grup.musteriId}`}
        className="mb-2 inline-block text-sm text-[#6db8ff] hover:underline"
      >
        ‹ {grup.musteri.adSoyadUnvan}
      </Link>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#8fb4e8]">Grup Dosya</p>
      <h1 className="mb-1 text-2xl font-semibold tracking-tight text-white">{grup.ad}</h1>
      {grup.dosyalar.length >= 2 && (
        <Link
          href={`/kokpit/finans/musteri-iliskileri/${grup.musteriId}/cari-hesap?sayfa=g-${grup.id}`}
          className="mb-3 inline-block rounded-full border border-white/15 px-3.5 py-1.5 text-xs text-white/80 hover:bg-white/[0.08]"
        >
          Grup ekonomisini aç (tek panelden giriş) →
        </Link>
      )}
      {grup.notlar && <p className="mb-6 max-w-2xl text-sm text-white/50">{grup.notlar}</p>}

      <h2 className="mb-3 mt-6 text-lg font-semibold tracking-tight text-white">
        Cari Hesap Özeti (Küme Toplamı)
      </h2>
      <p className="mb-3 text-sm text-white/45">
        Müvekkilden bu ticari ilişki/uyuşmazlık için gelen paranın ve kümedeki tüm dosyalara
        işlenen masrafların toplamı — müvekkilin bize gönderdiği bir avans hangi dosyaya
        harcanırsa harcansın burada tek bir cari hesap olarak izlenir.
      </p>
      <div className="mb-8">
        <CariHesapOzeti ozet={ozet} />
      </div>

      <h2 className="mb-3 text-lg font-semibold tracking-tight text-white">
        Dosya Bazlı Kırılım
      </h2>
      <p className="mb-3 text-sm text-white/45">
        Grup toplamının hangi dosyadan geldiği. Kayıtlar ilgili dosyada durur; düzeltme ve iptal oradan yapılır.
      </p>
      <div className="mb-8">
        <GrupDosyaKirilimi satirlar={kirilim} />
      </div>

      <h2 className="mb-3 text-lg font-semibold tracking-tight text-white">
        Tüm Dosyaların Dökümü
      </h2>
      <p className="mb-3 text-sm text-white/45">
        Kümedeki tüm dosyalara işlenen masraflar ve müvekkilden gelen paranın dağıtım kalemleri,
        tek bir kronolojik listede.
      </p>
      <div className="mb-8">
        <DokumTablosu satirlar={dokum} />
      </div>

      <h2 className="mb-3 text-lg font-semibold tracking-tight text-white">
        Dosyalar ({grup.dosyalar.length})
      </h2>
      {grup.dosyalar.length === 0 ? (
        <p className="text-sm text-white/40">Bu kümeye henüz dosya bağlanmadı.</p>
      ) : (
        <div className="glass overflow-x-auto rounded-2xl">
          <table className="w-full text-left text-sm">
            <thead className="text-white/50">
              <tr>
                <th className="px-4 py-3 font-medium">Kokpit No</th>
                <th className="px-4 py-3 font-medium">Dosya No</th>
                <th className="px-4 py-3 font-medium">Konu</th>
                <th className="px-4 py-3 font-medium">Birim</th>
                <th className="px-4 py-3 font-medium">Karşı Taraf</th>
                <th className="px-4 py-3 font-medium">Bağlı Olduğu Dosya</th>
                <th className="px-4 py-3 font-medium">Durum</th>
              </tr>
            </thead>
            <tbody>
              {grup.dosyalar.map((dosya) => (
                <tr key={dosya.id} className="border-t border-white/[0.06] hover:bg-white/[0.04]">
                  <td className="px-4 py-3">
                    <Link
                      href={`/kokpit/dava-dosyalari/${dosya.id}`}
                      className="font-medium text-white hover:text-[#6db8ff] hover:underline"
                    >
                      {kokpitNoGoster(dosya)}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-white/60">{dosya.dosyaNo ?? "—"}</td>
                  <td className="px-4 py-3 text-white/85">{dosya.konu}</td>
                  <td className="px-4 py-3 text-white/60">{dosya.birimAdi ?? "—"}</td>
                  <td className="px-4 py-3 text-white/60">
                    {dosya.karsiTaraflar.length > 0
                      ? dosya.karsiTaraflar.map((kt) => kt.karsiTaraf.ad).join(", ")
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-white/60">
                    {dosya.bagliOlduguDosya ? (
                      <Link
                        href={`/kokpit/dava-dosyalari/${dosya.bagliOlduguDosya.id}`}
                        className="hover:text-[#6db8ff] hover:underline"
                      >
                        {dosya.bagliOlduguDosya.dosyaNo ?? dosya.bagliOlduguDosya.konu}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${dosyaDurumSinifi(dosya.durum.kod)}`}>
                      {dosya.durum.etiket}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

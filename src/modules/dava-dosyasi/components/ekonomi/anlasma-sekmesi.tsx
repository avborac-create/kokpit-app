import Link from "next/link";
import { secenekleriGetir } from "@/core/secenek/secenek-service";
import { NeIcin } from "./ne-icin";
import { AnlasmaUcreti } from "./anlasma-tutari";
import { Alan, Etiket } from "@/core/ui/form";
import { TarihGirdisi } from "@/core/ui/tarih-girdisi";
import { GonderButonu } from "@/core/ui/gonder-butonu";
import { akdiVekaletDurumu, anlasmaListesi, dosyaAnlasmalari, kdvliTutar, type AnlasmaVerisi, type BorcDurumu } from "@/modules/dava-dosyasi/lib/anlasma";
import { anlasmaAkdiVekaleteYaz, anlasmaDosyayaKopyala, anlasmaIptalDurumu, anlasmaKaydet } from "@/modules/dava-dosyasi/lib/anlasma-actions";

const KONULAR = ["İhtarname gönderimi", "Tedbir talebi", "Dava ikamesi", "İcra takibi", "Arabuluculuk", "İstinaf / Temyiz", "Danışmanlık"];
const para = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const tarih = new Intl.DateTimeFormat("tr-TR");
const bedelYazi = (a: AnlasmaVerisi) => {
  const tutar = kdvliTutar(a);
  if (a.yuzde === null) return tutar !== null ? para.format(tutar) : "Tutar girilmedi";
  const oran = `%${a.yuzde.toLocaleString("tr-TR")}`;
  if (tutar === null || a.matrah === null) return `${oran} · tutar henüz belli değil`;
  return `${para.format(tutar)} (${para.format(a.matrah)} üzerinden ${oran})`;
};

// Muvekkil ile buro arasindaki ucret anlasmalari; bir dosyada birden fazla olabilir
// (ör. ihtarname icin sabit bedel + sozlesme degeri uzerinden yuzde).
export async function AnlasmaSekmesi({
  musteriId,
  dosyaId,
  silmeYetkisiVar,
  secili,
}: {
  musteriId: string;
  dosyaId?: string;
  silmeYetkisiVar: boolean;
  secili?: string; // menüden seçilen: anlaşma id'si ya da "yeni"; boşsa hepsi
}) {
  const tumu = await anlasmaListesi(musteriId, dosyaId ?? null);
  const gecerli = tumu.filter((a) => !a.iptalTarihi);
  const iptaller = tumu.filter((a) => a.iptalTarihi);
  const genel = dosyaId ? (await anlasmaListesi(musteriId, null)).filter((a) => !a.iptalTarihi) : [];
  const dosyalar = !dosyaId ? await dosyaAnlasmalari(musteriId) : [];
  const toplam = gecerli.reduce((t, a) => t + (kdvliTutar(a) ?? 0), 0);
  const vekalet = dosyaId ? await akdiVekaletDurumu(musteriId, dosyaId, tumu) : null;
  const kanallar = (await secenekleriGetir("odeme_yontemi")).map((y) => ({ id: y.id, etiket: y.etiket }));
  const yeni = secili === "yeni";
  const tek = gecerli.find((a) => a.id === secili);
  const hepsi = !yeni && !tek;

  return (
    <div>
      {hepsi && <p className="mb-3 text-sm text-white/55">
        {dosyaId
          ? "Bu dosya için müvekkil ile yapılan anlaşmalar. Birden fazla anlaşma ekleyebilirsiniz."
          : "Müvekkilin genel anlaşmaları. Dosyaya özel olanlar o dosyanın Ekonomi > Anlaşma bölümünden girilir."}
      </p>}

      {hepsi && gecerli.length === 0 && <p className="mb-3 text-sm text-white/45">Henüz anlaşma girilmemiş.</p>}
      {gecerli.map((a, i) => {
        if (yeni || (tek && a.id !== tek.id)) return null;
        return (
          <div key={a.id} className="mb-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <h3 className="mb-2 text-sm font-semibold text-white/55">Anlaşma {i + 1}</h3>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-6 gap-y-1.5">
              <dt className="text-sm text-white/55">Konu</dt>
              <dd className={`text-base font-semibold ${a.konu ? "text-white" : "text-[#ffb340]"}`}>{a.konu || "Girilmemiş"}</dd>
              <dt className="text-sm text-white/55">Anlaşma tarihi</dt>
              <dd className="text-base text-white">{a.anlasmaTarihi ? tarih.format(a.anlasmaTarihi) : "—"}</dd>
              <dt className="text-sm text-white/55">Tutar</dt>
              <dd className="text-base font-semibold tabular-nums text-white">
                {bedelYazi(a)}
                {kdvliTutar(a) !== null && a.kdvDahilMi !== null && (
                  <span className="ml-2 text-sm font-normal text-white/55">{a.kdvDahilMi ? "KDV dahil" : `KDV hariç tutara %${a.kdvOrani} eklendi`}</span>
                )}
              </dd>
              {a.odemeKanali && (
                <>
                  <dt className="text-sm text-white/55">Ödeme kanalı</dt>
                  <dd className="text-base text-white">{a.odemeKanali}</dd>
                </>
              )}
              {vekalet && <VekaletSatirlari anlasma={a} dosyaId={dosyaId!} durum={vekalet.durumlar.get(a.id)} sahipsizBorc={vekalet.sahipsizBorc} />}
            </dl>

            <details className="mt-3">
              <summary className="cursor-pointer text-sm text-[#6db8ff]">{a.konu ? "Düzenle" : "Konu ekle / Düzenle"}</summary>
              <AnlasmaFormu musteriId={musteriId} dosyaId={dosyaId} anlasma={a} kanallar={kanallar} borclandirildi={vekalet?.durumlar.has(a.id)} />
              {silmeYetkisiVar && (
                <form action={anlasmaIptalDurumu.bind(null, a.id, true)} className="mt-2">
                  <button className="text-xs text-[#ff7a70] underline">Anlaşmayı iptal et (geri alınabilir)</button>
                </form>
              )}
            </details>
            {a.kaydedenAdi && (
              <p className="mt-2 text-xs text-white/35">
                Son değişiklik: {a.kaydedenAdi} · {tarih.format(a.guncellemeTarihi)}
              </p>
            )}
          </div>
        );
      })}
      {hepsi && gecerli.length > 1 && (
        <p className="mb-3 text-sm text-white/70">
          Tutarı belli anlaşmaların toplamı: <b className="tabular-nums text-white">{para.format(toplam)}</b>
        </p>
      )}

      {(yeni || (hepsi && gecerli.length === 0)) && (
        <div className="mb-4">
          <h3 className="mb-1 text-base font-semibold text-white">Yeni anlaşma</h3>
          <AnlasmaFormu key={tumu.length} musteriId={musteriId} dosyaId={dosyaId} kanallar={kanallar} />
        </div>
      )}

      {!tek && genel.length > 0 && (
        <div className="mb-4 rounded-2xl border border-white/10 p-4">
          <p className="text-xs font-semibold text-white/55">Müvekkilin genel anlaşmaları</p>
          {genel.map((a) => (
            <div key={a.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm text-white/80">
              <span>
                {a.konu || "Genel anlaşma"} · {bedelYazi(a)}
              </span>
              <form action={anlasmaDosyayaKopyala.bind(null, a.id, dosyaId!)}>
                <GonderButonu varyant="ikincil" bekleyenMetin="Ekleniyor…">
                  Bu dosyaya ekle
                </GonderButonu>
              </form>
            </div>
          ))}
        </div>
      )}

      {hepsi && iptaller.length > 0 && (
        <details className="mb-4 text-sm">
          <summary className="cursor-pointer text-white/45">İptal edilen anlaşmalar ({iptaller.length})</summary>
          {iptaller.map((a) => (
            <div key={a.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 text-white/55">
              <span>
                <s>
                  {a.konu || "Anlaşma"} · {bedelYazi(a)}
                </s>{" "}
                · {tarih.format(a.iptalTarihi!)} · {a.kaydedenAdi}
              </span>
              {silmeYetkisiVar && (
                <form action={anlasmaIptalDurumu.bind(null, a.id, false)}>
                  <button className="text-[#6db8ff] underline">Geri al</button>
                </form>
              )}
            </div>
          ))}
        </details>
      )}

      {hepsi && !dosyaId && dosyalar.length > 0 && (
        <div className="mt-6">
          <h3 className="mb-2 text-sm font-semibold text-white">Dosyalara Özel Anlaşmalar</h3>
          <div className="glass overflow-x-auto rounded-2xl">
            <table className="w-full text-left text-sm">
              <thead className="text-white/50">
                <tr>
                  <th className="px-4 py-3 font-medium">Dosya</th>
                  <th className="px-4 py-3 font-medium">Konu</th>
                  <th className="px-4 py-3 text-right font-medium">Tutar</th>
                </tr>
              </thead>
              <tbody>
                {dosyalar.map((a) => (
                  <tr key={a.id} className="border-t border-white/[0.06]">
                    <td className="whitespace-nowrap px-4 py-3 text-white/85">{a.dosyaEtiketi}</td>
                    <td className="px-4 py-3 text-white/85">{a.konu ?? "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-white/85">{bedelYazi(a)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// "Akdi Vekalet'e borc yazildi mi, tahsil edildi mi?" satirlari.
function VekaletSatirlari({ anlasma, dosyaId, durum, sahipsizBorc }: { anlasma: AnlasmaVerisi; dosyaId: string; durum?: BorcDurumu; sahipsizBorc: number }) {
  // 104: Akdi Vekalet hesabinin menu kodu (duzeltme ve mahsup o hesaptan yapilir)
  const hesap = `/kokpit/dava-dosyalari/${dosyaId}?sekme=ekonomi&alt=104`;
  const tutarVar = (kdvliTutar(anlasma) ?? 0) > 0;
  return (
    <>
      <dt className="text-sm text-white/55">Akdi Vekalet</dt>
      <dd className="text-base">
        {durum ? (
          <span className="text-white">
            <b className="text-[#30d158]">✓ Borçlandırıldı</b> · {tarih.format(durum.borcTarihi)}
            {durum.tutar !== kdvliTutar(anlasma) && <span className="text-[#ffb340]"> · hesaptaki borç {para.format(durum.tutar)}</span>}{" "}
            <Link href={hesap} className="ml-2 text-sm text-[#6db8ff] underline">
              Hesapta gör
            </Link>
          </span>
        ) : tutarVar ? (
          <>
            <form action={anlasmaAkdiVekaleteYaz.bind(null, anlasma.id)}>
              <GonderButonu varyant="ikincil" bekleyenMetin="Yazılıyor…">
                Akdi Vekalet’i borçlandır
              </GonderButonu>
            </form>
            {sahipsizBorc > 0 && (
              <p className="mt-1 text-sm text-[#ffb340]">
                Dikkat: hesapta {para.format(sahipsizBorc)} borç zaten var.{" "}
                <Link href={hesap} className="underline">
                  Önce bakın
                </Link>
              </p>
            )}
          </>
        ) : (
          <span className="text-white/60">Önce tutarı girin</span>
        )}
      </dd>
      <dt className="text-sm text-white/55">Tahsil edildi mi?</dt>
      <dd className="text-base">
        {!durum ? (
          <span className="text-white/60">—</span>
        ) : durum.tahsil >= durum.tutar ? (
          <span className="text-white">
            <b className="text-[#30d158]">✓ Evet</b>
            {durum.tahsilTarihi && ` · ${tarih.format(durum.tahsilTarihi)}`}
          </span>
        ) : (
          <span className="text-white">
            <b className="text-[#ffb340]">{durum.tahsil > 0 ? "Kısmen" : "Hayır"}</b>
            {durum.tahsil > 0 && ` · ${para.format(durum.tahsil)} tahsil edildi`} · {para.format(durum.tutar - durum.tahsil)} bekliyor
          </span>
        )}
      </dd>
    </>
  );
}

function AnlasmaFormu({
  musteriId,
  dosyaId,
  anlasma: on,
  kanallar,
  borclandirildi,
}: {
  musteriId: string;
  dosyaId?: string;
  anlasma?: AnlasmaVerisi;
  kanallar: { id: string; etiket: string }[];
  borclandirildi?: boolean;
}) {
  const k = on?.id ?? "yeni";
  const korunan = {
    odemeSekliId: on?.odemeSekliId ?? "",
    masrafSorumlusuId: on?.masrafSorumlusuId ?? "",
    odemePlani: on?.odemePlani ?? "",
    basariPrimi: on?.basariPrimi ?? "",
    belgeReferansi: on?.belgeReferansi ?? "",
    notlar: on?.notlar ?? "",
  };
  return (
    <form action={anlasmaKaydet.bind(null, musteriId, dosyaId ?? "", on?.id ?? "")} className="glass mt-2 grid max-w-xl grid-cols-1 gap-3 rounded-2xl p-4">
      {Object.entries(korunan).map(([ad, deger]) => (
        <input key={ad} type="hidden" name={ad} value={deger} />
      ))}
      <Alan>
        <Etiket htmlFor={`an-tarih-${k}`}>Anlaşma tarihi (isteğe bağlı)</Etiket>
        <TarihGirdisi id={`an-tarih-${k}`} name="anlasmaTarihi" defaultValue={on?.anlasmaTarihi ? on.anlasmaTarihi.toISOString().slice(0, 10) : ""} />
      </Alan>
      <div className="col-span-full">
        <NeIcin ad="konu" soru="Anlaşma sağlanan konu" secenekler={KONULAR} ilk={on?.konu ?? ""} />
      </div>
      <AnlasmaUcreti
        kimlik={k}
        bedel={on?.hizmetBedeli ?? null}
        yuzde={on?.yuzde ?? null}
        matrah={on?.matrah ?? null}
        kdvDahilMi={on?.kdvDahilMi ?? true}
        kdvOrani={on?.kdvOrani ?? 20}
        kanallar={kanallar}
        kanalId={on?.odemeKanaliId ?? ""}
        borcSecenegi={!dosyaId ? "yok" : borclandirildi ? "yazilmis" : "sor"}
      />
      <div className="col-span-full">
        <GonderButonu>{on ? "Değişikliği Kaydet" : "Anlaşmayı Ekle"}</GonderButonu>
      </div>
    </form>
  );
}

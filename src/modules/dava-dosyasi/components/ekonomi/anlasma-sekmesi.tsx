import { NeIcin } from "./ne-icin";
import { Alan, Etiket, Girdi, MetinAlani, Secim } from "@/core/ui/form";
import { GonderButonu } from "@/core/ui/gonder-butonu";
import { ParaGirdisi } from "@/core/ui/para-girdisi";
import { SecenekDuzenleyiciPenceresi } from "@/core/secenek/secenek-duzenleyici-penceresi";
import { secenekleriGetir } from "@/core/secenek/secenek-service";
import { prisma } from "@/core/db/prisma";
import { anlasmaBedeli, anlasmaListesi, dosyaAnlasmalari, kdvliTutar, type AnlasmaVerisi } from "@/modules/dava-dosyasi/lib/anlasma";
import { secenekListesiTumDegerlerle } from "@/modules/dava-dosyasi/lib/cari-sistem";
import { anlasmaAkdiVekaleteYaz, anlasmaBorcBagla, anlasmaDosyayaKopyala, anlasmaIptalDurumu, anlasmaKaydet } from "@/modules/dava-dosyasi/lib/anlasma-actions";

const KONULAR = ["İhtarname gönderimi", "Tedbir talebi", "Dava ikamesi", "İcra takibi", "Arabuluculuk", "İstinaf / Temyiz", "Danışmanlık"];
const para = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const tarih = new Intl.DateTimeFormat("tr-TR");
const kdvYazi = (dahil: boolean | null, oran: number) =>
  dahil === true ? "KDV dahil" : dahil === false ? `KDV hariç (+%${oran})` : "KDV belirtilmedi";
const bedelYazi = (a: AnlasmaVerisi) => {
  const bedel = anlasmaBedeli(a);
  if (a.yuzde === null) return bedel !== null ? para.format(bedel) : "Bedel girilmedi";
  return bedel !== null ? `%${a.yuzde.toLocaleString("tr-TR")} · ${para.format(bedel)}` : `%${a.yuzde.toLocaleString("tr-TR")} · değer bekleniyor`;
};

type Secenekler = {
  odemeSekilleri: { id: string; etiket: string }[];
  masrafSorumlulari: { id: string; etiket: string }[];
  odemeListesi: Awaited<ReturnType<typeof secenekListesiTumDegerlerle>> | null;
  masrafListesi: Awaited<ReturnType<typeof secenekListesiTumDegerlerle>> | null;
};
type Borc = { id: string; tarih: Date; tutar: number };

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
  const [odemeSekilleri, masrafSorumlulari, odemeListesi, masrafListesi, tumu] = await Promise.all([
    secenekleriGetir("anlasma_odeme_sekli"),
    secenekleriGetir("anlasma_masraf_sorumlusu"),
    silmeYetkisiVar ? secenekListesiTumDegerlerle("anlasma_odeme_sekli") : null,
    silmeYetkisiVar ? secenekListesiTumDegerlerle("anlasma_masraf_sorumlusu") : null,
    anlasmaListesi(musteriId, dosyaId ?? null),
  ]);
  const secenekler: Secenekler = { odemeSekilleri, masrafSorumlulari, odemeListesi, masrafListesi };
  const gecerli = tumu.filter((a) => !a.iptalTarihi);
  const iptaller = tumu.filter((a) => a.iptalTarihi);
  const genel = dosyaId ? (await anlasmaListesi(musteriId, null)).filter((a) => !a.iptalTarihi) : [];
  const dosyalar = !dosyaId ? await dosyaAnlasmalari(musteriId) : [];
  // Dosyanin Akdi Vekalet borclari: anlasmaya bagli olani gostermek ve elle yazilmisi baglamak icin.
  const borclar: Borc[] = dosyaId
    ? (
        await prisma.cariHareketi.findMany({
          where: { musteriId, dosyaId, yon: "BORC", hesap: { eskiKod: "akdi_vekalet_hesabi" } },
          select: { id: true, tarih: true, tutar: true },
          orderBy: { tarih: "asc" },
        })
      ).map((b) => ({ ...b, tutar: Number(b.tutar) }))
    : [];
  const bagliBorclar = new Set(tumu.map((a) => a.borcHareketiId));
  const serbestBorclar = borclar.filter((b) => !bagliBorclar.has(b.id));
  const toplam = gecerli.reduce((t, a) => t + (kdvliTutar(a) ?? 0), 0);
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
        const tutar = kdvliTutar(a);
        const bagli = borclar.find((b) => b.id === a.borcHareketiId);
        const adaylar = bagli || tutar === null ? [] : serbestBorclar.filter((b) => Math.abs(b.tutar - tutar) < 0.005);
        return (
          <div key={a.id} className="mb-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3 className="text-base font-semibold uppercase text-white">{a.konu ? `Anlaşma ${i + 1}: ${a.konu}` : `Anlaşma ${i + 1}`}</h3>
              <p className="text-base font-semibold tabular-nums text-white">{bedelYazi(a)}</p>
            </div>
            <p className="mt-1 text-xs text-white/55">
              {[
                kdvYazi(a.kdvDahilMi, a.kdvOrani),
                tutar !== null && a.kdvDahilMi === false ? `KDV'li ${para.format(tutar)}` : null,
                a.matrah !== null ? `değer ${para.format(a.matrah)}` : null,
                a.anlasmaTarihi ? tarih.format(a.anlasmaTarihi) : null,
                a.odemeSekli,
                a.masrafSorumlusu ? `masraflar: ${a.masrafSorumlusu}` : null,
                a.basariPrimi ? `başarı primi: ${a.basariPrimi}` : null,
                a.belgeReferansi,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {a.odemePlani && <p className="mt-1 text-xs text-white/55">Ödeme planı: {a.odemePlani}</p>}
            {a.notlar && <p className="mt-1 text-xs text-white/55">{a.notlar}</p>}

            {dosyaId && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                {bagli ? (
                  <>
                    <span className="text-[#32d74b]">
                      ✓ Hesaba yazıldı: {para.format(bagli.tutar)} · {tarih.format(bagli.tarih)}
                    </span>
                    {tutar !== null && Math.abs(bagli.tutar - tutar) >= 0.005 && (
                      <span className="text-[#ffd08a]">Anlaşma tutarından farklı; hesaptaki kaydı düzeltin.</span>
                    )}
                    <form action={anlasmaBorcBagla.bind(null, a.id, "")}>
                      <button className="text-white/45 underline hover:text-white">Bağı kaldır</button>
                    </form>
                  </>
                ) : tutar !== null && tutar > 0 ? (
                  <>
                    {adaylar.length > 0 && (
                      <>
                        <span className="text-[#ffd08a]">
                          Bu tutarda borç hesapta zaten var ({tarih.format(adaylar[0].tarih)}).
                        </span>
                        <form action={anlasmaBorcBagla.bind(null, a.id, adaylar[0].id)}>
                          <GonderButonu bekleyenMetin="Bağlanıyor…">Bu anlaşmaya bağla</GonderButonu>
                        </form>
                      </>
                    )}
                    {/* Hesapta borç varken ikinci kayıt tek tıkla yazılmasın. */}
                    {borclar.length > 0 ? (
                      <details>
                        <summary className="cursor-pointer text-white/55 underline">Yine de yeni borç yaz…</summary>
                        <p className="my-1 text-[#ffd08a]">
                          Bu dosyada Akdi Vekalet’e zaten {para.format(borclar.reduce((t, b) => t + b.tutar, 0))} borç yazılı. Bu ayrı bir ücretse devam edin.
                        </p>
                        <form action={anlasmaAkdiVekaleteYaz.bind(null, a.id)}>
                          <GonderButonu varyant="ikincil" bekleyenMetin="Yazılıyor…">
                            {`${para.format(tutar)} ikinci borç olarak yaz`}
                          </GonderButonu>
                        </form>
                      </details>
                    ) : (
                      <form action={anlasmaAkdiVekaleteYaz.bind(null, a.id)}>
                        <GonderButonu varyant="ikincil" bekleyenMetin="Yazılıyor…">
                          {`${para.format(tutar)} Akdi Vekalet'e borç yaz`}
                        </GonderButonu>
                      </form>
                    )}
                  </>
                ) : (
                  <span className="text-white/45">Değer girilince hesaba yazılabilir (görev açıldı).</span>
                )}
              </div>
            )}

            <details className="mt-3">
              <summary className="cursor-pointer text-xs text-[#6db8ff]">Düzenle</summary>
              <AnlasmaFormu musteriId={musteriId} dosyaId={dosyaId} anlasma={a} secenekler={secenekler} />
              {silmeYetkisiVar && (
                <form action={anlasmaIptalDurumu.bind(null, a.id, true)} className="mt-2">
                  <button className="text-xs text-[#ff7a70] underline">Anlaşmayı iptal et (geri alınabilir)</button>
                </form>
              )}
            </details>
            {a.kaydedenAdi && (
              <p className="mt-2 text-[11px] text-white/35">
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
          <AnlasmaFormu key={tumu.length} musteriId={musteriId} dosyaId={dosyaId} secenekler={secenekler} />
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
                  <th className="px-4 py-3 text-right font-medium">Bedel</th>
                  <th className="px-4 py-3 font-medium">KDV</th>
                </tr>
              </thead>
              <tbody>
                {dosyalar.map((a) => (
                  <tr key={a.id} className="border-t border-white/[0.06]">
                    <td className="whitespace-nowrap px-4 py-3 text-white/85">{a.dosyaEtiketi}</td>
                    <td className="px-4 py-3 text-white/85">{a.konu ?? "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-white/85">{bedelYazi(a)}</td>
                    <td className="px-4 py-3 text-white/60">{kdvYazi(a.kdvDahilMi, a.kdvOrani)}</td>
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

function AnlasmaFormu({
  musteriId,
  dosyaId,
  anlasma: on,
  secenekler,
}: {
  musteriId: string;
  dosyaId?: string;
  anlasma?: AnlasmaVerisi;
  secenekler: Secenekler;
}) {
  const k = on?.id ?? "yeni";
  const { odemeSekilleri, masrafSorumlulari, odemeListesi, masrafListesi } = secenekler;
  return (
    <form action={anlasmaKaydet.bind(null, musteriId, dosyaId ?? "", on?.id ?? "")} className="glass mt-2 grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-2 md:grid-cols-4">
      <div className="col-span-1 sm:col-span-2 md:col-span-4">
        <NeIcin ad="konu" soru="Anlaşmanın konusu" secenekler={KONULAR} zorunlu={false} ilk={on?.konu ?? ""} />
      </div>
      <Alan>
        <Etiket htmlFor={`an-bedel-${k}`}>Sabit Bedel</Etiket>
        <ParaGirdisi id={`an-bedel-${k}`} name="hizmetBedeli" defaultValue={on?.hizmetBedeli ?? undefined} />
      </Alan>
      <Alan>
        <Etiket htmlFor={`an-yuzde-${k}`}>ya da Yüzde (%)</Etiket>
        <Girdi id={`an-yuzde-${k}`} name="yuzde" inputMode="decimal" placeholder="ör. 5" defaultValue={on?.yuzde ?? ""} />
      </Alan>
      <div className="col-span-1 sm:col-span-2">
        <Alan>
          <Etiket htmlFor={`an-matrah-${k}`}>Yüzdenin uygulanacağı değer (makine / sözleşme)</Etiket>
          <ParaGirdisi id={`an-matrah-${k}`} name="matrah" defaultValue={on?.matrah ?? undefined} />
        </Alan>
      </div>
      <Alan>
        <Etiket htmlFor={`an-kdv-${k}`}>KDV</Etiket>
        <Secim id={`an-kdv-${k}`} name="kdv" defaultValue={on?.kdvDahilMi === true ? "dahil" : on?.kdvDahilMi === false ? "haric" : ""}>
          <option value="">Belirtilmedi</option>
          <option value="dahil">KDV dahil</option>
          <option value="haric">KDV hariç (üstüne eklenir)</option>
        </Secim>
      </Alan>
      <Alan>
        <Etiket htmlFor={`an-tarih-${k}`}>Anlaşma Tarihi</Etiket>
        <Girdi id={`an-tarih-${k}`} name="anlasmaTarihi" type="date" defaultValue={on?.anlasmaTarihi ? on.anlasmaTarihi.toISOString().slice(0, 10) : ""} />
      </Alan>
      <details className="col-span-full">
        <summary className="cursor-pointer text-sm font-medium text-[#6db8ff]">Diğer ayrıntılar (KDV oranı, ödeme, masraf, belge, not)</summary>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4">
      <Alan>
        <Etiket htmlFor={`an-oran-${k}`}>KDV Oranı (%)</Etiket>
        <Girdi id={`an-oran-${k}`} name="kdvOrani" type="number" step="0.01" min="0" defaultValue={on?.kdvOrani ?? 20} />
      </Alan>
      <Alan>
        <div className="flex items-center justify-between gap-2">
          <Etiket htmlFor={`an-odeme-${k}`}>Ödeme Şekli</Etiket>
          {odemeListesi && <SecenekDuzenleyiciPenceresi listeId={odemeListesi.id} baslik="Ödeme Şekli" degerler={odemeListesi.degerler} />}
        </div>
        <Secim id={`an-odeme-${k}`} name="odemeSekliId" defaultValue={on?.odemeSekliId ?? ""}>
          <option value="">Belirtilmedi</option>
          {odemeSekilleri.map((o) => (
            <option key={o.id} value={o.id}>
              {o.etiket}
            </option>
          ))}
        </Secim>
      </Alan>
      <Alan>
        <div className="flex items-center justify-between gap-2">
          <Etiket htmlFor={`an-masraf-${k}`}>Masrafları Kim Üstlenir</Etiket>
          {masrafListesi && <SecenekDuzenleyiciPenceresi listeId={masrafListesi.id} baslik="Masraf Sorumlusu" degerler={masrafListesi.degerler} />}
        </div>
        <Secim id={`an-masraf-${k}`} name="masrafSorumlusuId" defaultValue={on?.masrafSorumlusuId ?? ""}>
          <option value="">Belirtilmedi</option>
          {masrafSorumlulari.map((o) => (
            <option key={o.id} value={o.id}>
              {o.etiket}
            </option>
          ))}
        </Secim>
      </Alan>
      <Alan>
        <Etiket htmlFor={`an-basari-${k}`}>Başarı Primi</Etiket>
        <Girdi id={`an-basari-${k}`} name="basariPrimi" placeholder="ör. 50.000 TL" defaultValue={on?.basariPrimi ?? ""} />
      </Alan>
      <div className="col-span-1 sm:col-span-2">
        <Alan>
          <Etiket htmlFor={`an-belge-${k}`}>Belge / Sözleşme Referansı</Etiket>
          <Girdi id={`an-belge-${k}`} name="belgeReferansi" placeholder="ör. vekâlet sözleşmesi no / klasör" defaultValue={on?.belgeReferansi ?? ""} />
        </Alan>
      </div>
      <div className="col-span-1 sm:col-span-2 md:col-span-4">
        <Alan>
          <Etiket htmlFor={`an-plan-${k}`}>Ödeme Planı (taksitler, vadeler)</Etiket>
          <MetinAlani id={`an-plan-${k}`} name="odemePlani" rows={2} placeholder="ör. 3 eşit taksit: 01.11 / 01.12 / 01.01" defaultValue={on?.odemePlani ?? ""} />
        </Alan>
      </div>
      <div className="col-span-1 sm:col-span-2 md:col-span-4">
        <Alan>
          <Etiket htmlFor={`an-not-${k}`}>Notlar</Etiket>
          <MetinAlani id={`an-not-${k}`} name="notlar" rows={2} defaultValue={on?.notlar ?? ""} />
        </Alan>
      </div>
        </div>
      </details>
      <div className="col-span-1 sm:col-span-2 md:col-span-4">
        <GonderButonu>{on ? "Değişikliği Kaydet" : "Anlaşmayı Ekle"}</GonderButonu>
      </div>
    </form>
  );
}

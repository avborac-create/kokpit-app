"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alan, Etiket, Girdi, MetinAlani, Secim } from "@/core/ui/form";
import { Dugme } from "@/core/ui/button";
import { akisAsamaAdiDegistir, akisAsamaEkle, akisAsamaGeriAl, akisAsamaGorevAc, akisAsamaGorunurluk, akisAsamaKaydet, akisAsamaTasi } from "../lib/actions";
import { asamaNoktaStili } from "@/modules/dava-dosyasi/lib/asama-rengi";
import { IHTAR, sureSonu, type AkisAsamasi, type AkisIzi, type IhtarVerisi } from "../lib/tanim";

const trTarih = (g: string) => new Date(`${g.slice(0, 10)}T12:00:00`).toLocaleDateString("tr-TR");
const kucukDugme = "rounded-full border border-white/25 px-3 py-1 text-xs font-semibold text-white/75 hover:border-[#8fb4e8] hover:text-white disabled:opacity-30";

// Dosyanin akis cizgisi (ihtar ve ozel akislar). Her adim cizginin altinda YERINDE acilir: bilgiler girilir,
// duzeltilir, asama ilerletilir ya da geri alinir. Yonetici adimlari da yerinde duzenler.
export function AkisBandi({
  dosyaId,
  akis,
  baslik,
  asamalar,
  seciliId,
  veri,
  gecmis,
  karsiTaraflar,
  avukatlar,
  sorumluId,
  yonetici,
  acikGorevler,
  bugun,
  renkler,
}: {
  dosyaId: string;
  akis: string; // akis anahtari
  baslik: string;
  asamalar: AkisAsamasi[];
  seciliId: string | null;
  veri: IhtarVerisi | null;
  gecmis: AkisIzi[];
  karsiTaraflar: string[];
  avukatlar: { id: string; adSoyad: string }[];
  sorumluId: string | null;
  yonetici: boolean;
  acikGorevler: string[]; // acik gorevi olan asama id'leri
  bugun: string; // yyyy-mm-dd
  renkler?: Record<string, string>;
}) {
  const router = useRouter();
  const [bekliyor, baslat] = useTransition();
  const [hata, setHata] = useState<string | null>(null);
  const [acikId, setAcikId] = useState<string | null>(null);
  const [duzenleme, setDuzenleme] = useState(false);
  const [yeniAd, setYeniAd] = useState("");

  // Gizlenen bir adim dosyanin su anki durumuysa cizgide kalmaya devam eder.
  const yol = asamalar.filter((a) => a.aktifMi || a.id === seciliId);
  const gizliler = asamalar.filter((a) => !a.aktifMi);
  const sira = yol.findIndex((a) => a.id === seciliId);
  const secili = sira >= 0 ? yol[sira] : null;
  const acik = yol.find((a) => a.id === acikId) ?? null;
  const ihtar = akis === IHTAR;
  const akisIzleri = gecmis.filter((g) => g.akis === akis);
  const son = sureSonu(veri?.tebligTarihi ?? null, veri?.cevapSuresiGun ?? null);
  const kalan = son ? Math.round((Date.parse(son) - Date.parse(bugun)) / 86_400_000) : null;
  const sureAsamasiGecildi = sira >= 0 && yol.findIndex((a) => a.kod === "sure_doldu") >= 0 && sira >= yol.findIndex((a) => a.kod === "sure_doldu");
  // Sure dolduysa "Yasal Sure Doldu" adimi yesil yanar (cevap gelmediyse).
  const yesilIsik = ihtar && kalan !== null && kalan < 0 && !veri?.cevapGeldi && !sureAsamasiGecildi;
  // Geri alinmamis en az bir gecis varsa geri alinabilir.
  const ozelKod = ihtar ? acik?.kod : undefined;
  const geriAlinabilir = Boolean(seciliId) && akisIzleri.reduce((n, g) => n + (g.islem === "gecis" ? 1 : g.islem === "geri" ? -1 : 0), 0) > 0;

  function calistir(is: () => Promise<{ hata?: string }>, tamamlaninca?: () => void) {
    setHata(null);
    baslat(async () => {
      const s = await is();
      if (s.hata) {
        setHata(s.hata);
        return;
      }
      tamamlaninca?.();
      router.refresh();
    });
  }

  // Dugmeye gore: asamaya gec ya da yalniz bilgileri kaydet.
  function kaydet(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!acik) return;
    const dugme = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const gec = dugme?.value === "gec";
    const f = new FormData(e.currentTarget);
    calistir(() => akisAsamaKaydet(dosyaId, acik.id, gec, f), () => setAcikId(null));
  }

  // Bir asamada girilen son olay tarihi / notu (geri alinan kayitlar da bilgi olarak durur).
  const sonIz = (kod: string) => [...akisIzleri].reverse().find((g) => g.asama === kod && g.islem !== "geri" && g.islem !== "akis");

  function altBilgi(a: AkisAsamasi): string {
    if (a.kod === "ptt_surecinde" && ihtar) return veri?.tebligDurumu === "IADE" ? "Bila tebliğ" : veri?.gonderimTarihi ? trTarih(veri.gonderimTarihi) : "";
    if (a.kod === "teblig_edildi" && ihtar) return veri?.tebligTarihi ? trTarih(veri.tebligTarihi) : "";
    if (a.kod === "sure_doldu" && ihtar) return son ? `son gün ${trTarih(son)}` : "";
    const t = sonIz(a.kod)?.tarih;
    return t ? trTarih(t) : "";
  }

  return (
    <div className={`glass mb-3 rounded-2xl border border-[var(--accent)]/30 bg-gradient-to-r from-[var(--accent-soft)] to-transparent px-3 py-2.5 sm:px-4 sm:py-3 ${bekliyor ? "opacity-80" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <div className="min-w-[9rem]">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8fb4e8]">{baslik}</p>
          <p className={`text-lg font-bold leading-tight sm:text-xl ${secili ? "text-white" : "text-white/40"}`}>{secili?.etiket ?? "Başlamadı"}</p>
          {veri?.cevapGeldi ? (
            <p className="text-xs font-semibold text-emerald-300">Cevap geldi</p>
          ) : kalan !== null && !sureAsamasiGecildi ? (
            <p className={`text-xs font-semibold ${kalan < 0 ? "text-emerald-300" : "text-amber-200"}`}>
              {kalan > 0 ? `Cevap süresine ${kalan} gün` : kalan === 0 ? "Cevap süresinin son günü" : "● Süre doldu — harekete geçilebilir"}
            </p>
          ) : null}
        </div>

        <ol className="order-3 m-0 flex min-w-0 basis-full list-none overflow-x-auto px-1 pb-1 pt-1.5 sm:order-2 sm:basis-0 sm:flex-1" aria-label={baslik}>
            {yol.length === 0 && <li className="text-xs text-white/55">Bu akışta henüz adım yok. “Adımları düzenle” ile ekleyin.</li>}
          {yol.map((a, i) => {
            const aktif = a.id === seciliId;
            const gecildi = sira > i;
            return (
              <li key={a.id} className="relative min-w-[6.5rem] flex-1">
                {i > 0 && <span aria-hidden className={`absolute left-0 top-[7px] h-[3px] w-1/2 ${sira >= i ? "bg-[var(--accent)]" : "bg-white/15"}`} />}
                {i < yol.length - 1 && <span aria-hidden className={`absolute right-0 top-[7px] h-[3px] w-1/2 ${gecildi ? "bg-[var(--accent)]" : "bg-white/15"}`} />}
                <button
                  type="button"
                  onClick={() => {
                    setHata(null);
                    setAcikId(acikId === a.id ? null : a.id);
                  }}
                  aria-expanded={acikId === a.id}
                  className="group relative flex w-full flex-col items-center gap-1 px-1 text-center"
                >
                  <span style={!(yesilIsik && a.kod === "sure_doldu") ? asamaNoktaStili(renkler?.[a.kod], aktif, gecildi) ?? undefined : undefined} className={`relative z-[1] h-[17px] w-[17px] rounded-full border-[3px] ${renkler?.[a.kod] && !(yesilIsik && a.kod === "sure_doldu") ? "" : yesilIsik && a.kod === "sure_doldu" ? "border-emerald-400 bg-emerald-400 shadow-[0_0_0_4px_rgba(52,211,153,0.3)]" : aktif ? "border-[var(--accent)] bg-[var(--accent)] shadow-[0_0_0_4px_rgba(143,180,232,0.25)]" : gecildi ? "border-[var(--accent)] bg-[var(--accent)]" : "border-white/25 bg-[#2f343c] group-hover:border-[#8fb4e8]"}`} />
                  <span className={`text-xs leading-tight sm:text-xs ${aktif ? "font-bold text-white" : "font-medium text-white/60 group-hover:text-white"} ${acikId === a.id ? "underline underline-offset-4" : ""}`}>{a.etiket}</span>
                  <span className="text-xs leading-tight text-white/45">
                    {altBilgi(a)}
                    {acikGorevler.includes(a.id) ? " · görevde" : ""}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>

        <div className="order-2 flex flex-wrap gap-2 sm:order-3">
          {geriAlinabilir && (
            <button type="button" disabled={bekliyor} onClick={() => calistir(() => akisAsamaGeriAl(dosyaId))} className={kucukDugme}>
              ↶ Geri al
            </button>
          )}
          {yonetici && (
            <button type="button" onClick={() => setDuzenleme(!duzenleme)} aria-pressed={duzenleme} className={kucukDugme}>
              {duzenleme ? "Düzenlemeyi bitir" : "✎ Adımları düzenle"}
            </button>
          )}
        </div>
      </div>

      {duzenleme && (
        <div className="mt-3 rounded-xl border border-white/15 bg-black/15 p-3">
          <p className="mb-2 text-xs text-white/60">Buradaki değişiklik bu akışı kullanan tüm dosyalarda geçerlidir. Ad kutusundan çıkınca kaydedilir.</p>
          <ul className="flex flex-col gap-1.5">
            {asamalar.filter((a) => a.aktifMi).map((a, i, liste) => (
              <li key={a.id} className="flex flex-wrap items-center gap-1.5">
                <span className="w-5 text-xs text-white/45">{i + 1}.</span>
                <input
                  key={a.etiket}
                  defaultValue={a.etiket}
                  maxLength={40}
                  aria-label={`${i + 1}. adımın adı`}
                  onBlur={(e) => {
                    const ad = e.target.value.trim();
                    if (ad && ad !== a.etiket) calistir(() => akisAsamaAdiDegistir(a.id, ad));
                  }}
                  onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
                  className="min-w-[14rem] rounded-lg border border-white/25 bg-black/20 px-3 py-1 text-sm text-white outline-none focus:border-[var(--accent)]"
                />
                <button type="button" disabled={bekliyor || i === 0} onClick={() => calistir(() => akisAsamaTasi(a.id, -1))} className={kucukDugme} aria-label="Öne al">↑</button>
                <button type="button" disabled={bekliyor || i === liste.length - 1} onClick={() => calistir(() => akisAsamaTasi(a.id, 1))} className={kucukDugme} aria-label="Sona al">↓</button>
                <button type="button" disabled={bekliyor} onClick={() => calistir(() => akisAsamaGorunurluk(a.id, false))} className={kucukDugme}>Gizle</button>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <input value={yeniAd} maxLength={40} onChange={(e) => setYeniAd(e.target.value)} placeholder="Yeni adım adı" className="min-w-[14rem] rounded-lg border border-white/25 bg-black/20 px-3 py-1 text-sm text-white outline-none focus:border-[var(--accent)]" />
            <button type="button" disabled={bekliyor || !yeniAd.trim()} onClick={() => calistir(() => akisAsamaEkle(akis, yeniAd), () => setYeniAd(""))} className={kucukDugme}>+ Adım ekle</button>
          </div>
          {gizliler.length > 0 && (
            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-white/50">
              Gizlenenler:
              {gizliler.map((a) => (
                <button key={a.id} type="button" disabled={bekliyor} onClick={() => calistir(() => akisAsamaGorunurluk(a.id, true))} className={kucukDugme}>
                  {a.etiket} — geri getir
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {acik && (
        <form key={acik.id} onSubmit={kaydet} className="mt-3 rounded-xl border border-white/15 bg-black/15 p-3">
          <p className="mb-2 text-sm font-semibold text-white">{acik.etiket}</p>
          <div className="grid gap-x-4 sm:grid-cols-3">
            {ozelKod === "atandi" && (
              <Alan>
                <Etiket htmlFor="ih-sorumlu">Kime atandı</Etiket>
                <Secim id="ih-sorumlu" name="sorumluAvukatId" defaultValue={sorumluId ?? ""}>
                  <option value="">Seçin…</option>
                  {avukatlar.map((a) => (
                    <option key={a.id} value={a.id}>{a.adSoyad}</option>
                  ))}
                </Secim>
              </Alan>
            )}
            {ozelKod === "ptt_surecinde" && <PttAlanlari veri={veri} karsiTaraflar={karsiTaraflar} bugun={bugun} />}
            {ozelKod === "teblig_edildi" && (
              <Alan>
                <Etiket htmlFor="ih-ttar">Tebliğ tarihi</Etiket>
                <Girdi id="ih-ttar" type="date" name="tebligTarihi" required max={bugun} defaultValue={veri?.tebligTarihi ?? ""} />
              </Alan>
            )}
            {(ozelKod === "teblig_edildi" || ozelKod === "sure_doldu") && (
              <Alan>
                <Etiket htmlFor="ih-sure">Cevap süresi (gün)</Etiket>
                <Girdi id="ih-sure" type="number" min={0} max={3650} name="cevapSuresiGun" defaultValue={veri?.cevapSuresiGun ?? ""} />
              </Alan>
            )}
            {ozelKod === "sure_doldu" && (
              <Alan>
                <Etiket htmlFor="ih-cevap">Cevap geldi mi?</Etiket>
                <input type="hidden" name="cevapVar" value="1" />
                <label className="flex items-center gap-2 pt-2 text-sm text-white">
                  <input id="ih-cevap" type="checkbox" name="cevapGeldi" defaultChecked={veri?.cevapGeldi ?? false} className="onay-kutusu" /> Evet
                </label>
              </Alan>
            )}
            {ozelKod !== "ptt_surecinde" && ozelKod !== "teblig_edildi" && (
              <Alan>
                <Etiket htmlFor="ih-olay">Tarih</Etiket>
                <Girdi id="ih-olay" type="date" name="olayTarihi" defaultValue={sonIz(acik.kod)?.tarih ?? (acik.kod === "sure_doldu" ? (son ?? bugun) : bugun)} />
              </Alan>
            )}
          </div>
          {(ozelKod === "teblig_edildi" || ozelKod === "sure_doldu") && son && (
            <p className="mb-2 text-xs text-white/60">Kayıtlı bilgiye göre sürenin son günü {trTarih(son)}. Son gün hafta sonuna ya da resmî tatile rastlarsa ilk iş gününe uzatılmıştır (idari izinler hariç).</p>
          )}
          <Alan>
            <Etiket htmlFor="ih-not">Not</Etiket>
            <MetinAlani id="ih-not" name="asamaNotu" rows={2} defaultValue={sonIz(acik.kod)?.not ?? ""} />
          </Alan>
          <div className="flex flex-wrap items-center gap-2">
            {acik.id !== seciliId && (
              <Dugme type="submit" name="islem" value="gec" disabled={bekliyor}>Bu aşamaya geç</Dugme>
            )}
            <button type="submit" name="islem" value="bilgi" disabled={bekliyor} className={kucukDugme} formNoValidate>
              {acik.id === seciliId ? "Değişikliği kaydet" : "Aşamayı değiştirmeden kaydet"}
            </button>
            {acik.id !== seciliId &&
              (acikGorevler.includes(acik.id) ? (
                <span className="text-xs text-white/55">Açık görev var; bu aşamaya geçince kapanır.</span>
              ) : (
                <button type="button" disabled={bekliyor} onClick={() => calistir(() => akisAsamaGorevAc(dosyaId, acik.id))} className={kucukDugme}>
                  Şimdi yapılamıyor — görev yap
                </button>
              ))}
            <button type="button" onClick={() => setAcikId(null)} className={`${kucukDugme} ml-auto`}>Kapat</button>
          </div>
        </form>
      )}

      {hata && <p className="mt-2 text-xs text-[#ff7a70]">{hata}</p>}

      {(gecmis.length > 0 || (ihtar && veri?.not)) && (
        <details className="mt-2 text-xs text-white/55">
          <summary className="cursor-pointer">Akış geçmişi ({gecmis.length})</summary>
          {ihtar && veri?.not && <p className="mt-1">Önceki not: {veri.not}</p>}
          <ul className="mt-1 flex flex-col gap-0.5">
            {[...gecmis].reverse().map((g, i) => (
              <li key={`${g.t}-${i}`}>
                {new Date(g.t).toLocaleString("tr-TR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Istanbul" })} · {g.kim} ·{" "}
                {g.islem === "akis" ? `akışı değiştirdi${g.ad ? ` (“${g.ad}” aşamasındayken)` : ""}` : g.islem === "gecis" ? `“${g.ad}” aşamasına geçti` : g.islem === "geri" ? `“${g.ad}” geçişini geri aldı` : `“${g.ad}” bilgisini kaydetti`}
                {g.not ? ` — ${g.not}` : ""}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function PttAlanlari({ veri, karsiTaraflar, bugun }: { veri: IhtarVerisi | null; karsiTaraflar: string[]; bugun: string }) {
  const [yol, setYol] = useState(veri?.yol ?? "");
  const alan = (ad: "noterlik" | "yevmiyeNo" | "kepAdresi" | "kepGonderimNo" | "barkodNo", baslik: string) => (
    <Alan>
      <Etiket htmlFor={`ih-${ad}`}>{baslik}</Etiket>
      <Girdi id={`ih-${ad}`} name={ad} defaultValue={veri?.[ad] ?? ""} />
    </Alan>
  );
  return (
    <>
      <Alan>
        <Etiket htmlFor="ih-yol">Gönderim yolu</Etiket>
        <Secim id="ih-yol" name="yol" value={yol} onChange={(e) => setYol(e.target.value)}>
          <option value="">Seçin…</option>
          <option value="NOTER">Noter</option>
          <option value="KEP">KEP</option>
        </Secim>
      </Alan>
      {yol === "NOTER" && alan("noterlik", "Noterlik")}
      {yol === "NOTER" && alan("yevmiyeNo", "Yevmiye no")}
      {yol === "KEP" && alan("kepAdresi", "KEP adresi")}
      {yol === "KEP" && alan("kepGonderimNo", "KEP gönderim no")}
      {alan("barkodNo", "PTT barkod / takip no")}
      <Alan>
        <Etiket htmlFor="ih-gtar">Gönderim tarihi</Etiket>
        <Girdi id="ih-gtar" type="date" name="gonderimTarihi" max={bugun} defaultValue={veri?.gonderimTarihi ?? ""} />
      </Alan>
      <Alan>
        <Etiket htmlFor="ih-muhatap">Muhatap</Etiket>
        <Girdi id="ih-muhatap" name="muhatap" list="ih-muhatap-liste" defaultValue={veri?.muhatap ?? ""} placeholder="Karşı taraf seçin ya da yazın" />
        <datalist id="ih-muhatap-liste">
          {karsiTaraflar.map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>
      </Alan>
      <Alan>
        <Etiket htmlFor="ih-tdurum">Tebliğ durumu</Etiket>
        <Secim id="ih-tdurum" name="tebligDurumu" defaultValue={veri?.tebligDurumu ?? "BEKLIYOR"}>
          <option value="BEKLIYOR">Bekliyor</option>
          <option value="IADE">Bila tebliğ</option>
          {veri?.tebligDurumu === "TEBLIG_EDILDI" && <option value="TEBLIG_EDILDI">Tebliğ edildi</option>}
        </Secim>
      </Alan>
    </>
  );
}

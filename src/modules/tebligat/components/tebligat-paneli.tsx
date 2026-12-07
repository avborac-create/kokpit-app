"use client";

import { useState, useTransition } from "react";
import { Girdi, Secim } from "@/core/ui/form";
import { Dugme } from "@/core/ui/button";
import { ilkIsGununeUzat } from "@/core/tarih/is-gunu";
import { tebligatDurumGuncelle, tebligatKaydet, tebligatSilmeDurumu } from "../lib/actions";

export type TebligatKaydi = {
  id: string;
  yon: string;
  baslik: string;
  muhatap: string | null;
  yol: string | null;
  barkod: string | null;
  gonderimTarihi: string | null; // yyyy-mm-dd
  tebligTarihi: string | null;
  durum: string;
  sureGun: number | null;
  sonTarih: string | null;
  not: string | null;
  bilaTarihi: string | null;
  bilaSebebi: string | null;
  evrakDondu: boolean;
  donusTarihi: string | null;
  silindi: boolean;
  gorevAcik: boolean;
  donusGorevAcik: boolean;
  gecmis: { t: string; kim: string; ozet: string }[];
};

const YOL_ADI: Record<string, string> = { UYAP: "UYAP e-Tebligat", PTT: "PTT", KEP: "KEP", NOTER: "Noter", ELDEN: "Elden", DIGER: "Diğer" };
const DURUM: Record<string, { ad: string; sinif: string }> = {
  BEKLIYOR: { ad: "Bekliyor", sinif: "bg-[#ffd60a]/15 text-[#ffd60a]" },
  TEBLIG_EDILDI: { ad: "Tebliğ edildi", sinif: "bg-[#32d74b]/15 text-[#32d74b]" },
  IADE: { ad: "Bila tebliğ", sinif: "bg-[#ff7a70]/15 text-[#ff7a70]" },
  GECERSIZ: { ad: "Geçersiz", sinif: "bg-white/10 text-white/60" },
};

const gunFormati = new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC" });
const goster = (t: string | null) => (t ? gunFormati.format(new Date(`${t}T00:00:00Z`)) : "—");

// Kalan gun (yerel bugune gore); negatifse sure gecmistir.
function kalanGun(son: string): number {
  const b = new Date();
  const bugun = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  return Math.round((new Date(`${son}T00:00:00Z`).getTime() - bugun) / 86400000);
}

// PTT sayfasi baska sitelerde gomulemiyor (X-Frame-Options) ve barkodlu dogrudan adresi yok; bu yuzden Kokpit icinde
// yuzen kucuk bir panel acilir: barkod panoya kopyalanir, kucuk bir PTT penceresi (popup) acilir, sonuc panelden islenir.
type PttHedef = { barkod: string; tebligat: TebligatKaydi | null };

function pttPenceresiAc(barkod: string) {
  const temiz = barkod.replace(/\s+/g, "");
  try {
    void navigator.clipboard?.writeText(temiz);
  } catch {
    // pano izni yoksa pencere yine acilir
  }
  const w = 520;
  const h = 760;
  window.open("https://www.ptt.gov.tr/", "kokpit-ptt-sorgu", `popup=yes,width=${w},height=${h},left=${Math.max(0, window.screenX + window.outerWidth - w - 24)},top=${window.screenY + 60},resizable=yes,scrollbars=yes`);
}

function PttSorguPaneli({ dosyaId, hedef, kapat }: { dosyaId: string; hedef: PttHedef; kapat: () => void }) {
  const t = hedef.tebligat;
  const [durum, setDurum] = useState(t?.durum ?? "BEKLIYOR");
  const [tarih, setTarih] = useState((t?.durum === "IADE" ? (t.bilaTarihi ?? t.tebligTarihi) : t?.tebligTarihi) ?? "");
  const [mesaj, setMesaj] = useState<{ hata?: string; tamam?: boolean } | null>(null);
  const [kopyalandi, setKopyalandi] = useState(false);
  const [bekliyor, baslat] = useTransition();

  function ac() {
    pttPenceresiAc(hedef.barkod);
    setKopyalandi(true);
  }
  function isle() {
    if (!t) return;
    baslat(async () => {
      const s = await tebligatDurumGuncelle(dosyaId, t.id, durum, tarih);
      setMesaj(s.hata ? { hata: s.hata } : { tamam: true });
    });
  }

  return (
    <div className="glass fixed bottom-4 right-4 z-50 w-[min(92vw,22rem)] rounded-2xl border border-white/15 p-4 shadow-2xl">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-white">PTT gönderi sorgusu</h3>
        <button type="button" onClick={kapat} aria-label="Kapat" className="text-lg leading-none text-white/60 hover:text-white">×</button>
      </div>
      {t && <p className="mb-2 truncate text-xs text-white/55">{t.baslik}</p>}
      <p className="mb-2 rounded-lg bg-white/[0.06] px-3 py-2 font-mono text-sm text-white">{hedef.barkod}</p>
      <button type="button" onClick={ac} className="mb-1 w-full rounded-lg bg-[#ffd60a]/90 px-3 py-2 text-sm font-semibold text-black hover:bg-[#ffd60a]">
        Barkodu kopyala ve PTT penceresini aç
      </button>
      <p className="mb-3 text-[11px] text-white/50">
        {kopyalandi ? "Barkod panoya kopyalandı: açılan küçük PTT penceresinde “Gönderi takip no” kutusuna yapıştırıp Sorgula’ya basın (Ctrl+V)." : "Küçük bir PTT penceresi açılır; barkod panoya kopyalanır, kutuya yapıştırmanız yeterli."}
      </p>
      {t ? (
        <div className="border-t border-white/10 pt-3">
          <p className="mb-2 text-xs font-medium text-white/70">Sorgu sonucunu buraya işleyin</p>
          <div className="mb-2 grid grid-cols-2 gap-2">
            <Secim value={durum} onChange={(e) => { setDurum(e.target.value); setMesaj(null); }}>
              {Object.entries(DURUM).map(([k, v]) => (
                <option key={k} value={k}>{v.ad}</option>
              ))}
            </Secim>
            <Girdi type="date" value={tarih} onChange={(e) => { setTarih(e.target.value); setMesaj(null); }} aria-label={durum === "IADE" ? "Bila tarihi" : "Tebliğ tarihi"} />
          </div>
          <div className="flex items-center gap-3">
            <Dugme type="button" onClick={isle} disabled={bekliyor}>{bekliyor ? "Kaydediliyor…" : "Kaydet"}</Dugme>
            {mesaj?.tamam && <span className="text-xs text-emerald-300">Kaydedildi</span>}
            {mesaj?.hata && <span className="text-xs text-red-300">{mesaj.hata}</span>}
          </div>
        </div>
      ) : null}
    </div>
  );
}

// Dönüş evrakı yalniz fiziken donen yollarda ve bizim cikardigimiz (giden) tebligatta izlenir.
const donusIzlenir = (yon: string, yol: string) => yon === "GIDEN" && !["UYAP", "KEP", "ELDEN"].includes(yol);

function Grup({ baslik, children, alt }: { baslik?: string; children: React.ReactNode; alt?: string }) {
  return (
    <section className="mb-4">
      {baslik && <h3 className="mb-1.5 px-3 text-xs font-semibold text-white/55">{baslik}</h3>}
      <div className="divide-y divide-white/10 overflow-hidden rounded-xl bg-white/[0.06]">{children}</div>
      {alt && <p className="mt-1.5 px-3 text-[11px] text-white/50">{alt}</p>}
    </section>
  );
}

function Satir({ ad, children }: { ad: string; children: React.ReactNode }) {
  return (
    <label className="flex min-h-11 items-center justify-between gap-3 px-3.5">
      <span className="shrink-0 text-sm text-white">{ad}</span>
      {children}
    </label>
  );
}

const DEGER = "min-w-0 flex-1 border-0 bg-transparent py-2 text-right text-sm text-[var(--link)] placeholder:text-white/35 [&[type=date]]:flex-none";

function Bolmeli({ etiket, secili, secenekler, sec }: { etiket: string; secili: string; secenekler: [string, string][]; sec: (v: string) => void }) {
  return (
    <div className="p-2">
      <div role="group" aria-label={etiket} className="flex rounded-lg bg-black/15 p-0.5">
        {secenekler.map(([v, ad]) => (
          <button key={v} type="button" aria-pressed={secili === v} onClick={() => sec(v)} className={`flex-1 rounded-md px-1 py-1.5 text-[13px] ${secili === v ? "bg-white/20 font-semibold text-white shadow" : "text-white/65 hover:text-white"}`}>
            {ad}
          </button>
        ))}
      </div>
    </div>
  );
}

function Anahtar({ ad, name, acik, degis }: { ad: string; name: string; acik: boolean; degis: (v: boolean) => void }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-3 px-3.5">
      <span className="text-sm text-white">{ad}</span>
      <input type="hidden" name={name} value={acik ? "on" : ""} />
      <button type="button" role="switch" aria-checked={acik} aria-label={ad} onClick={() => degis(!acik)} className={`relative h-[25px] w-[42px] shrink-0 rounded-full transition-colors ${acik ? "bg-[#30b955]" : "bg-white/20"}`}>
        <span className={`absolute top-0.5 size-[21px] rounded-full bg-[#fff] shadow transition-all ${acik ? "left-[19px]" : "left-0.5"}`} />
      </button>
    </div>
  );
}

// Tek sutun, her satirda tek bilgi; yalniz o an gereken satirlar gorunur.
function Form({ dosyaId, kayit, karsiTaraflar, kapat, pttAc }: { dosyaId: string; kayit: TebligatKaydi | null; karsiTaraflar: string[]; kapat: () => void; pttAc: (h: PttHedef) => void }) {
  const [hata, setHata] = useState("");
  const [yon, setYon] = useState(kayit?.yon ?? "GELEN");
  const [yol, setYol] = useState(kayit?.yol ?? "");
  const [barkod, setBarkod] = useState(kayit?.barkod ?? "");
  const [durum, setDurum] = useState(kayit?.durum ?? "BEKLIYOR");
  const [tebligTarihi, setTebligTarihi] = useState(kayit?.tebligTarihi ?? "");
  const [sureGun, setSureGun] = useState(kayit?.sureGun?.toString() ?? "");
  const [sonTarih, setSonTarih] = useState(kayit?.sonTarih ?? "");
  const [gorevAc, setGorevAc] = useState(!kayit);
  const [evrakDondu, setEvrakDondu] = useState(kayit?.evrakDondu ?? false);
  const [donusGorevAc, setDonusGorevAc] = useState(false);
  const [bekliyor, baslat] = useTransition();
  const on = kayit?.id ?? "yeni";

  // Eski kayitta sure/son tarih varsa, durum degistirilmedikce gorunur kalir (veri sessizce silinmesin).
  const sureGorunur = durum === "TEBLIG_EDILDI" || (!!kayit && durum === kayit.durum && (!!kayit.sonTarih || kayit.sureGun !== null));
  const donusGorunur = donusIzlenir(yon, yol) || evrakDondu;
  const hesaplanan =
    tebligTarihi && sureGun !== "" && Number(sureGun) >= 0
      ? ilkIsGununeUzat(new Date(Date.parse(`${tebligTarihi}T00:00:00Z`) + Number(sureGun) * 86400000)).toISOString().slice(0, 10)
      : null;
  // Tarih ya da sure degisince elle girilmis son gun bosalir, yeniden hesaplanir.
  const sureSec = (v: string) => { setSureGun(v); setSonTarih(""); };

  function kaydet(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    baslat(async () => {
      const s = await tebligatKaydet(dosyaId, kayit?.id ?? null, f);
      if (s.hata) setHata(s.hata);
      else kapat();
    });
  }

  return (
    <form onSubmit={kaydet} onChange={() => setHata("")} className="mx-auto mb-4 w-full max-w-md">
      <input type="hidden" name="yon" value={yon} />
      <input type="hidden" name="durum" value={durum} />

      <Grup baslik="Evrak">
        <Satir ad="Evrak">
          <input name="baslik" required defaultValue={kayit?.baslik ?? ""} placeholder="ör. İhtarname" className={DEGER} />
        </Satir>
        <Bolmeli etiket="Yön" secili={yon} sec={setYon} secenekler={[["GELEN", "Gelen"], ["GIDEN", "Giden"]]} />
        <Satir ad="Muhatap">
          <input name="muhatap" list={`tb-muhatap-${on}`} defaultValue={kayit?.muhatap ?? ""} placeholder="Taraf seçin ya da yazın" className={DEGER} />
          <datalist id={`tb-muhatap-${on}`}>
            {karsiTaraflar.map((a) => (
              <option key={a} value={a} />
            ))}
          </datalist>
        </Satir>
      </Grup>

      <Grup baslik="Gönderim">
        <Satir ad="Yol">
          <select name="yol" value={yol} onChange={(e) => setYol(e.target.value)} className={DEGER}>
            <option value="">Seçin…</option>
            {Object.entries(YOL_ADI).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </Satir>
        {(yol === "" || yol === "PTT" || barkod !== "") && (
          <div className="flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <Satir ad="Barkod">
                <input name="barkod" value={barkod} onChange={(e) => setBarkod(e.target.value)} placeholder="Takip numarası" className={DEGER} />
              </Satir>
            </div>
            {barkod.trim() && (
              <button type="button" onClick={() => pttAc({ barkod, tebligat: kayit })} className="mr-3 shrink-0 text-xs font-semibold text-[var(--link)] hover:underline">
                Sorgula
              </button>
            )}
          </div>
        )}
        <Satir ad="Gönderim tarihi">
          <input type="date" name="gonderimTarihi" defaultValue={kayit?.gonderimTarihi ?? ""} className={DEGER} />
        </Satir>
      </Grup>

      <Grup baslik="Tebligat yapıldı mı?">
        <Bolmeli etiket="Tebligat sonucu" secili={durum} sec={setDurum} secenekler={Object.entries(DURUM).map(([k, v]) => [k, v.ad])} />
        {(durum === "TEBLIG_EDILDI" || durum === "GECERSIZ") && (
          <Satir ad="Tebliğ tarihi">
            <input type="date" name="tebligTarihi" value={tebligTarihi} onChange={(e) => { setTebligTarihi(e.target.value); setSonTarih(""); }} className={DEGER} />
          </Satir>
        )}
        {durum === "IADE" && (
          <>
            <Satir ad="Bila tarihi">
              <input type="date" name="bilaTarihi" defaultValue={kayit?.bilaTarihi ?? (kayit?.durum === "IADE" ? (kayit.tebligTarihi ?? "") : "")} className={DEGER} />
            </Satir>
            <Satir ad="Sebep">
              <input name="bilaSebebi" defaultValue={kayit?.bilaSebebi ?? ""} placeholder="ör. adreste tanınmıyor" className={DEGER} />
            </Satir>
          </>
        )}
      </Grup>

      {sureGorunur && (
        <Grup baslik="Süre" alt={!sonTarih && hesaplanan ? "Son gün hesaplandı; hafta sonu ve tatile gelirse ilk iş gününe uzar. Farklıysa elle yazın." : undefined}>
          <Bolmeli etiket="Hazır süreler" secili={sureGun} sec={sureSec} secenekler={[["7", "7"], ["10", "10"], ["14", "14"], ["30", "30"]]} />
          <Satir ad="Gün sayısı">
            <input type="number" min={0} name="sureGun" value={sureGun} onChange={(e) => sureSec(e.target.value)} placeholder="yok" className={DEGER} />
          </Satir>
          <Satir ad="Son gün">
            <input type="date" name="sonTarih" value={sonTarih || hesaplanan || ""} onChange={(e) => setSonTarih(e.target.value)} className={DEGER} />
          </Satir>
          {kayit?.gorevAcik ? (
            <p className="px-3.5 py-2.5 text-xs text-white/60">Görevi açık; son günü değiştirirseniz görev de güncellenir.</p>
          ) : (
            <Anahtar ad="Görev aç" name="gorevAc" acik={gorevAc} degis={setGorevAc} />
          )}
        </Grup>
      )}

      {donusGorunur && (
        <Grup baslik="Dönüş evrakı" alt={evrakDondu ? undefined : "Tebligatın sonucundan bağımsızdır; evrak dönene kadar “bekliyor” görünür."}>
          <Anahtar ad="Mercie döndü" name="evrakDondu" acik={evrakDondu} degis={setEvrakDondu} />
          {evrakDondu && (
            <Satir ad="Dönüş tarihi">
              <input type="date" name="donusTarihi" defaultValue={kayit?.donusTarihi ?? ""} className={DEGER} />
            </Satir>
          )}
          {!evrakDondu &&
            (kayit?.donusGorevAcik ? (
              <p className="px-3.5 py-2.5 text-xs text-white/60">Takip görevi açık; evrak dönünce kendiliğinden kapanır.</p>
            ) : (
              <Anahtar ad="Takip görevi aç" name="donusGorevAc" acik={donusGorevAc} degis={setDonusGorevAc} />
            ))}
        </Grup>
      )}

      <Grup>
        <textarea name="not" rows={2} defaultValue={kayit?.not ?? ""} placeholder="Not" aria-label="Not" className="block w-full border-0 bg-transparent px-3.5 py-2.5 text-sm text-white placeholder:text-white/35" />
      </Grup>

      {hata && <p className="mb-2 px-3 text-sm text-[#ff7a70]">{hata}</p>}
      <div className="flex items-center gap-3">
        <Dugme type="submit" disabled={bekliyor}>{bekliyor ? "Kaydediliyor…" : "Kaydet"}</Dugme>
        <button type="button" onClick={kapat} className="text-sm text-white/60 hover:text-white">Vazgeç</button>
        {kayit && (
          <button type="button" onClick={() => baslat(async () => { await tebligatSilmeDurumu(dosyaId, kayit.id, true); kapat(); })} className="ml-auto text-sm text-[#ff7a70] hover:underline">
            Sil
          </button>
        )}
      </div>
      {kayit && kayit.gecmis.length > 0 && (
        <details className="mt-3 px-3 text-xs text-white/55">
          <summary className="cursor-pointer">Değişiklik geçmişi</summary>
          <ul className="mt-1 space-y-0.5">
            {[...kayit.gecmis].reverse().map((g) => (
              <li key={g.t}>{new Intl.DateTimeFormat("tr-TR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Istanbul" }).format(new Date(g.t))} · {g.kim} · {g.ozet}</li>
            ))}
          </ul>
        </details>
      )}
    </form>
  );
}

// Dosya sayfasindaki "Tebligatlar" sekmesi: tebligat kaydi, PTT barkod sorgusu, sonuc, sure ve donus evraki takibi.
export function TebligatPaneli({ dosyaId, tebligatlar, karsiTaraflar }: { dosyaId: string; tebligatlar: TebligatKaydi[]; karsiTaraflar: string[] }) {
  const [form, setForm] = useState<string | null>(null); // "yeni" | tebligat id
  const [hizliBarkod, setHizliBarkod] = useState("");
  const [ptt, setPtt] = useState<PttHedef | null>(null);
  const [, baslat] = useTransition();
  const aktif = tebligatlar.filter((t) => !t.silindi);
  const silinenler = tebligatlar.filter((t) => t.silindi);

  return (
    <div className="glass max-w-2xl rounded-2xl p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-white">Tebligatlar</h2>
        {form !== "yeni" && <Dugme onClick={() => setForm("yeni")}>+ Tebligat ekle</Dugme>}
      </div>

      {form === "yeni" && <Form dosyaId={dosyaId} kayit={null} karsiTaraflar={karsiTaraflar} kapat={() => setForm(null)} pttAc={setPtt} />}
      {aktif.length === 0 && form !== "yeni" && <p className="text-sm text-white/55">Henüz tebligat kaydı yok.</p>}
      <ul className="flex flex-col gap-2">
        {aktif.map((t) => {
          if (form === t.id) return <li key={t.id}><Form dosyaId={dosyaId} kayit={t} karsiTaraflar={karsiTaraflar} kapat={() => setForm(null)} pttAc={setPtt} /></li>;
          const d = DURUM[t.durum] ?? DURUM.BEKLIYOR;
          const kalan = t.sonTarih && t.durum !== "GECERSIZ" ? kalanGun(t.sonTarih) : null;
          const gun = t.durum === "IADE" ? (t.bilaTarihi ?? t.tebligTarihi) : t.tebligTarihi;
          return (
            <li key={t.id}>
              <button type="button" onClick={() => setForm(t.id)} className="flex w-full items-center justify-between gap-3 rounded-xl bg-white/[0.06] px-3.5 py-3 text-left hover:bg-white/[0.1]">
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-white">{t.baslik}</span>
                  <span className="block text-xs text-white/55">{[t.yon === "GIDEN" ? "Giden" : "Gelen", t.yol ? YOL_ADI[t.yol] : null, t.muhatap].filter(Boolean).join(" · ")}</span>
                  <span className="mt-2 flex flex-wrap gap-1.5 text-xs font-medium">
                    <span className={`rounded-full px-2.5 py-0.5 ${d.sinif}`}>{d.ad}{gun ? ` · ${goster(gun)}` : ""}</span>
                    {(donusIzlenir(t.yon, t.yol ?? "") || t.evrakDondu) && (
                      <span className={`rounded-full px-2.5 py-0.5 ${t.evrakDondu ? "bg-white/10 text-white/70" : "bg-[#ffd60a]/15 text-[#ffd60a]"}`}>
                        Dönüş evrakı: {t.evrakDondu ? `döndü${t.donusTarihi ? ` · ${goster(t.donusTarihi)}` : ""}` : "bekliyor"}
                      </span>
                    )}
                    {t.sonTarih && (
                      <span className={`rounded-full px-2.5 py-0.5 ${kalan !== null && kalan < 0 ? "bg-[#ff7a70]/15 text-[#ff7a70]" : kalan !== null && kalan <= 3 ? "bg-[#ffd60a]/15 text-[#ffd60a]" : "bg-white/10 text-white/70"}`}>
                        {kalan === null ? `Son gün ${goster(t.sonTarih)}` : kalan < 0 ? `Süre ${-kalan} gün geçti` : kalan === 0 ? "Bugün son gün" : `${kalan} gün kaldı · ${goster(t.sonTarih)}`}
                      </span>
                    )}
                  </span>
                </span>
                <span aria-hidden className="shrink-0 text-lg text-[var(--link)]">›</span>
              </button>
            </li>
          );
        })}
      </ul>

      <form
        onSubmit={(e) => { e.preventDefault(); if (hizliBarkod.trim()) setPtt({ barkod: hizliBarkod.replace(/\s+/g, ""), tebligat: null }); }}
        className="mt-5 flex items-center gap-2 rounded-xl bg-white/[0.06] px-3.5"
      >
        <span className="shrink-0 text-sm text-white">PTT takip</span>
        <input value={hizliBarkod} onChange={(e) => setHizliBarkod(e.target.value)} placeholder="Barkod numarası" aria-label="PTT barkod numarası" className={`${DEGER} min-h-11`} />
        {hizliBarkod.trim() && <button type="submit" className="shrink-0 text-xs font-semibold text-[var(--link)] hover:underline">Sorgula</button>}
      </form>

      {silinenler.length > 0 && (
        <details className="mt-3 px-3 text-xs text-white/55">
          <summary className="cursor-pointer">Silinenler ({silinenler.length})</summary>
          <ul className="mt-1 space-y-1">
            {silinenler.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3">
                <span className="truncate">{t.baslik}</span>
                <button type="button" onClick={() => baslat(async () => { await tebligatSilmeDurumu(dosyaId, t.id, false); })} className="shrink-0 text-[var(--link)] hover:underline">Geri al</button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {ptt && <PttSorguPaneli key={`${ptt.tebligat?.id ?? "hizli"}-${ptt.barkod}`} dosyaId={dosyaId} hedef={ptt} kapat={() => setPtt(null)} />}
    </div>
  );
}

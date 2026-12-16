"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BELGE_TURU, IZIN_TURLERI, DURUMLAR, gunMetni, isGunuSay, trTarih, turAdi, type Iz } from "../lib/hesap";
import { durusmaUyarisi, hakDuzeltmesiEkle, hakDuzeltmesiIptal, iseGirisKaydet, unvanKaydet, izinBelgeYukle, izinDuzelt, izinGeriAl, izinIptal, izinKararVer, izinTalepEt } from "../lib/actions";

const GIRDI = "rounded-md border border-white/20 bg-black/20 px-3 py-1.5 text-sm text-white outline-none focus:border-[var(--accent)]";
const DUGME = "rounded-md px-3 py-1.5 text-xs font-semibold disabled:opacity-50";
const BIRINCIL = `${DUGME} bg-[var(--accent)] text-[#0b1d36]`;
const IKINCIL = `${DUGME} border border-white/20 text-white/80 hover:bg-white/10`;

type Kisi = { id: string; ad: string };

// Yeni izin talebi. Yonetici baska personel adina da girebilir; is gunu sayisi canli hesaplanir.
export function TalepFormu({ kisiler, benimId, yonetici, kalan }: { kisiler: Kisi[]; benimId: string; yonetici: boolean; kalan: number }) {
  const router = useRouter();
  const [kim, setKim] = useState(benimId);
  const [tur, setTur] = useState("YILLIK");
  const [belgeAmacli, setBelgeAmacli] = useState(false);
  const etkinTur = belgeAmacli ? BELGE_TURU : tur;
  const [bas, setBas] = useState("");
  const [bit, setBit] = useState("");
  const [yarim, setYarim] = useState(false);
  const [gerekce, setGerekce] = useState("");
  const [vekil, setVekil] = useState("");
  const [iletisim, setIletisim] = useState("");
  const [elleGun, setElleGun] = useState("");
  const [hata, setHata] = useState("");
  const [bekliyor, basla] = useTransition();
  const [cakisan, setCakisan] = useState<string[]>([]);
  useEffect(() => {
    if (!bas) return;
    let iptal = false;
    durusmaUyarisi(kim, bas, bit || bas).then((l) => !iptal && setCakisan(l));
    return () => {
      iptal = true;
    };
  }, [kim, bas, bit]);
  const hesap = isGunuSay(bas, bit || bas, yarim);
  const gun = yonetici && Number(elleGun.replace(",", ".")) > 0 ? Number(elleGun.replace(",", ".")) : hesap;
  const asiyor = etkinTur === "YILLIK" && kim === benimId && gun > kalan;
  const turBilgisi = IZIN_TURLERI.find((t) => t.k === etkinTur);

  function gonder() {
    basla(async () => {
      const s = await izinTalepEt({ kullaniciId: kim, tur: etkinTur, baslangic: bas, bitis: bit || bas, yarimGun: yarim, gerekce, vekilId: vekil, iletisim, gunSayisi: yonetici ? Number(elleGun.replace(",", ".")) || undefined : undefined });
      if (s.hata) return setHata(s.hata);
      setHata("");
      setBas("");
      setBit("");
      setGerekce("");
      setElleGun("");
      router.refresh();
    });
  }

  return (
    <div className="glass mb-5 rounded-2xl p-4">
      <p className="mb-3 text-sm font-medium text-white">Yeni izin talebi</p>
      <div className="flex flex-wrap gap-1.5">
        {IZIN_TURLERI.filter((t) => t.k !== BELGE_TURU).map((t) => (
          <button key={t.k} type="button" disabled={belgeAmacli} onClick={() => setTur(t.k)} className={`rounded-full border px-3 py-1 text-xs disabled:opacity-40 ${!belgeAmacli && tur === t.k ? "border-[var(--accent)] bg-[var(--accent)]/20 text-white" : "border-white/15 text-white/60 hover:bg-white/10"}`}>
            {t.ad}
          </button>
        ))}
      </div>
      <label className="mt-2 flex items-start gap-2 text-xs text-white/75">
        <input type="checkbox" className="mt-0.5" checked={belgeAmacli} onChange={(e) => setBelgeAmacli(e.target.checked)} />
        <span>
          İzin hakkından bağımsız, yalnızca belge amaçlı (belirtilen tarihler arasında izinde olduğunu belgelemek için)
          <span className="block text-[11px] text-white/45">İşaretlenirse kayıt yıllık izin hakkından ve bakiyeden düşmez; form çıktısında bu durum açıkça yazılır.</span>
        </span>
      </label>
      {turBilgisi && <p className="mt-1.5 text-[11px] text-white/45">{turBilgisi.ipucu}</p>}
      <div className="mt-3 grid gap-2 sm:grid-cols-3">
        {yonetici && (
          <label className="text-xs text-white/55">
            Personel
            <select value={kim} onChange={(e) => setKim(e.target.value)} className={`${GIRDI} mt-1 w-full`}>
              {kisiler.map((k) => (
                <option key={k.id} value={k.id}>{k.ad}{k.id === benimId ? " (ben)" : ""}</option>
              ))}
            </select>
          </label>
        )}
        <label className="text-xs text-white/55">
          Başlangıç
          <input type="date" value={bas} onChange={(e) => { setBas(e.target.value); if (!bit || bit < e.target.value) setBit(e.target.value); }} className={`${GIRDI} mt-1 w-full`} />
        </label>
        <label className="text-xs text-white/55">
          Bitiş (son izin günü)
          <input type="date" value={bit} min={bas} onChange={(e) => setBit(e.target.value)} className={`${GIRDI} mt-1 w-full`} />
        </label>
        <label className="text-xs text-white/55">
          Yerine bakacak kişi
          <select value={vekil} onChange={(e) => setVekil(e.target.value)} className={`${GIRDI} mt-1 w-full`}>
            <option value="">Seçilmedi</option>
            {kisiler.filter((k) => k.id !== kim).map((k) => (
              <option key={k.id} value={k.id}>{k.ad}</option>
            ))}
          </select>
        </label>
        <label className="text-xs text-white/55 sm:col-span-2">
          İzinde olduğu adres ve telefon
          <input value={iletisim} onChange={(e) => setIletisim(e.target.value)} placeholder="Adres, 05xx xxx xx xx" className={`${GIRDI} mt-1 w-full`} />
        </label>
        {yonetici && (
          <label className="text-xs text-white/55">
            Gün sayısını elle belirle
            <input value={elleGun} onChange={(e) => setElleGun(e.target.value)} placeholder={`otomatik: ${gunMetni(hesap)}`} className={`${GIRDI} mt-1 w-full`} />
          </label>
        )}
      </div>
      <label className="mt-2 flex items-center gap-2 text-xs text-white/65">
        <input type="checkbox" checked={yarim} onChange={(e) => setYarim(e.target.checked)} /> Yarım gün (yalnız tek günlük izinde)
      </label>
      <textarea value={gerekce} onChange={(e) => setGerekce(e.target.value)} rows={2} placeholder="Gerekçe / açıklama (isteğe bağlı)" className={`${GIRDI} mt-2 w-full`} />
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <button type="button" disabled={bekliyor || !bas} onClick={gonder} className={BIRINCIL}>Talebi gönder</button>
        {bas && <span className="text-xs text-white/60">{hesap === 0 && !elleGun ? "Seçilen günlerde iş günü yok" : `${gunMetni(gun)} iş günü`}</span>}
        {asiyor && <span className="text-xs text-amber-300">Yıllık izin bakiyenizi ({gunMetni(kalan)} gün) aşıyor; yönetici yine de onaylayabilir.</span>}
        {hata && <span className="text-xs text-[#ff7a70]">{hata}</span>}
      </div>
      {bas && cakisan.length > 0 && (
        <p className="mt-2 text-xs text-amber-300">
          Bu tarihlerde duruşma var ({cakisan.length}): {cakisan.join("; ")}. Talep yine gönderilebilir; yönetici bunu görerek karar verir.
        </p>
      )}
    </div>
  );
}

export type TalepKaydi = {
  id: string;
  kullaniciId: string;
  personel: string;
  tur: string;
  baslangic: string;
  bitis: string;
  gunSayisi: number;
  yarimGun: boolean;
  gerekce: string | null;
  vekil: string | null;
  durum: string;
  kararNotu: string | null;
  belgeVar: boolean;
  belgeAd: string | null;
  gecmis: Iz[];
  cakisma: string[];
};

export function TalepKarti({ t, yonetici, benimId }: { t: TalepKaydi; yonetici: boolean; benimId: string }) {
  const router = useRouter();
  const [hata, setHata] = useState("");
  const [not, setNot] = useState("");
  const [mod, setMod] = useState<"" | "karar" | "iptal" | "duzelt" | "iz">("");
  const [d, setD] = useState({ tur: t.tur, bas: t.baslangic, bit: t.bitis, yarim: t.yarimGun, gerekce: t.gerekce ?? "", gun: String(t.gunSayisi) });
  const [bekliyor, basla] = useTransition();
  const durum = DURUMLAR[t.durum as keyof typeof DURUMLAR];
  const sahibi = t.kullaniciId === benimId;
  const etkin = t.durum === "BEKLIYOR" || t.durum === "ONAYLANDI";

  function calistir(is: () => Promise<{ hata?: string }>) {
    basla(async () => {
      const s = await is();
      if (s.hata) return setHata(s.hata);
      setHata("");
      setMod("");
      setNot("");
      router.refresh();
    });
  }

  return (
    <div className="glass rounded-xl p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        {yonetici && <b className="text-white">{t.personel}</b>}
        <span className="text-white/85">{turAdi(t.tur)}</span>
        <span className="text-white/60">{trTarih(t.baslangic)}{t.baslangic !== t.bitis ? ` – ${trTarih(t.bitis)}` : ""}</span>
        <span className="text-white/45">· {gunMetni(t.gunSayisi)} gün</span>
        <span className={`ml-auto rounded-full px-2 py-0.5 text-[11px] ${durum?.sinif}`}>{durum?.ad ?? t.durum}</span>
      </div>
      {(t.vekil || t.gerekce) && (
        <p className="mt-1 text-xs text-white/50">{t.vekil ? `Yerine bakacak: ${t.vekil}. ` : ""}{t.gerekce}</p>
      )}
      {t.kararNotu && <p className="mt-1 text-xs text-white/50">Karar notu: {t.kararNotu}</p>}
      {t.cakisma.length > 0 && (t.durum === "BEKLIYOR" || t.durum === "ONAYLANDI") && (
        <p className="mt-1 text-xs text-amber-300">Duruşma çakışması ({t.cakisma.length}): {t.cakisma.join("; ")}</p>
      )}
      {t.durum === "ONAYLANDI" && !t.belgeVar && <p className="mt-1 text-xs text-amber-300">İmzalı form henüz yüklenmedi (personele görev açıldı).</p>}

      <div className="mt-2 flex flex-wrap items-center gap-2">
        {etkin && (
          <a href={`/api/personel-izin/${t.id}/pdf`} target="_blank" className={IKINCIL}>Formu aç / yazdır</a>
        )}
        {t.belgeVar && (
          <a href={`/api/personel-izin/${t.id}/belge`} target="_blank" className={IKINCIL}>İmzalı belge{t.belgeAd ? `: ${t.belgeAd.slice(0, 24)}` : ""}</a>
        )}
        {etkin && (sahibi || yonetici) && (
          <label className={`${IKINCIL} cursor-pointer`}>
            {t.belgeVar ? "Belgeyi değiştir" : "İmzalı formu yükle"}
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const fd = new FormData();
                fd.set("dosya", f);
                calistir(() => izinBelgeYukle(t.id, fd));
                e.target.value = "";
              }}
            />
          </label>
        )}
        {yonetici && t.durum === "BEKLIYOR" && <button type="button" className={BIRINCIL} onClick={() => setMod(mod === "karar" ? "" : "karar")}>Karar ver</button>}
        {(t.durum === "BEKLIYOR" ? sahibi || yonetici : t.durum === "ONAYLANDI" && yonetici) && <button type="button" className={IKINCIL} onClick={() => setMod(mod === "duzelt" ? "" : "duzelt")}>Düzelt</button>}
        {etkin && (yonetici || (sahibi && t.durum === "BEKLIYOR")) && <button type="button" className={IKINCIL} onClick={() => setMod(mod === "iptal" ? "" : "iptal")}>İptal et</button>}
        {yonetici && (t.durum === "IPTAL" || t.durum === "REDDEDILDI") && <button type="button" disabled={bekliyor} className={IKINCIL} onClick={() => calistir(() => izinGeriAl(t.id))}>Geri al</button>}
        <button type="button" className="text-[11px] text-white/40 hover:text-white/70" onClick={() => setMod(mod === "iz" ? "" : "iz")}>Kayıt geçmişi</button>
      </div>

      {mod === "karar" && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input value={not} onChange={(e) => setNot(e.target.value)} placeholder="Not (red için zorunlu)" className={`${GIRDI} min-w-[220px] flex-1`} />
          <button type="button" disabled={bekliyor} className={BIRINCIL} onClick={() => calistir(() => izinKararVer(t.id, "ONAYLA", not))}>Onayla</button>
          <button type="button" disabled={bekliyor} className={IKINCIL} onClick={() => calistir(() => izinKararVer(t.id, "REDDET", not))}>Reddet</button>
        </div>
      )}
      {mod === "iptal" && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input value={not} onChange={(e) => setNot(e.target.value)} placeholder="İptal nedeni (isteğe bağlı)" className={`${GIRDI} min-w-[220px] flex-1`} />
          <button type="button" disabled={bekliyor} className={IKINCIL} onClick={() => calistir(() => izinIptal(t.id, not))}>İptali onayla</button>
          <span className="text-[11px] text-white/40">Kayıt silinmez; yıllık izin bakiyesi geri gelir, yönetici geri alabilir.</span>
        </div>
      )}
      {mod === "duzelt" && (
        <div className="mt-2 grid gap-2 sm:grid-cols-4">
          <select value={d.tur} onChange={(e) => setD({ ...d, tur: e.target.value })} className={GIRDI}>
            {IZIN_TURLERI.map((x) => <option key={x.k} value={x.k}>{x.ad}</option>)}
          </select>
          <input type="date" value={d.bas} onChange={(e) => setD({ ...d, bas: e.target.value })} className={GIRDI} />
          <input type="date" value={d.bit} min={d.bas} onChange={(e) => setD({ ...d, bit: e.target.value })} className={GIRDI} />
          {yonetici ? <input value={d.gun} onChange={(e) => setD({ ...d, gun: e.target.value })} title="Gün sayısı" className={GIRDI} /> : <span className="self-center text-xs text-white/50">{gunMetni(isGunuSay(d.bas, d.bit, d.yarim))} iş günü</span>}
          <input value={d.gerekce} onChange={(e) => setD({ ...d, gerekce: e.target.value })} placeholder="Gerekçe" className={`${GIRDI} sm:col-span-3`} />
          <button type="button" disabled={bekliyor} className={BIRINCIL} onClick={() => calistir(() => izinDuzelt(t.id, { tur: d.tur, baslangic: d.bas, bitis: d.bit, yarimGun: d.yarim, gerekce: d.gerekce, gunSayisi: yonetici ? Number(d.gun.replace(",", ".")) || 0 : 0 }))}>Kaydet</button>
          {yonetici && <p className="text-[11px] text-white/40 sm:col-span-4">Tarih değişince gün sayısını yeniden yazın; boş/0 bırakırsanız otomatik hesaplanır. Onaylı kayıt onayda kalır, değişiklik geçmişe yazılır.</p>}
        </div>
      )}
      {mod === "iz" && (
        <ul className="mt-2 space-y-0.5 text-[11px] text-white/50">
          {t.gecmis.map((g, i) => (
            <li key={i}>{new Date(g.t).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })} — {g.kim}: {g.ozet}</li>
          ))}
        </ul>
      )}
      {hata && <p className="mt-1 text-xs text-[#ff7a70]">{hata}</p>}
    </div>
  );
}

export type PersonelBakiyesi = {
  id: string;
  ad: string;
  iseGiris: string | null;
  unvan: string | null;
  kazanilan: number;
  duzeltme: number;
  kullanilan: number;
  bekleyen: number;
  kalan: number;
  duzeltmeler: { id: string; gun: number; aciklama: string }[];
};

// Yonetici: personel bazinda bakiye, ise giris tarihi ve elle hak duzeltmesi.
export function BakiyeTablosu({ satirlar }: { satirlar: PersonelBakiyesi[] }) {
  const router = useRouter();
  const [hata, setHata] = useState("");
  const [bekliyor, basla] = useTransition();
  const [acik, setAcik] = useState("");
  const [gun, setGun] = useState("");
  const [acik2, setAcik2] = useState("");
  const calistir = (is: () => Promise<{ hata?: string }>) =>
    basla(async () => {
      const s = await is();
      if (s.hata) return setHata(s.hata);
      setHata("");
      setGun("");
      setAcik2("");
      router.refresh();
    });
  return (
    <div className="glass mb-5 overflow-x-auto rounded-2xl p-4">
      <p className="mb-2 text-sm font-medium text-white">Personel izin bakiyeleri</p>
      <table className="w-full min-w-[720px] text-left text-xs text-white/75">
        <thead className="text-white/45">
          <tr><th className="py-1">Personel</th><th>Unvan</th><th>İşe giriş</th><th>Kazanılan</th><th>Düzeltme</th><th>Kullanılan</th><th>Bekleyen</th><th>Kalan</th><th /></tr>
        </thead>
        <tbody>
          {satirlar.map((p) => (
            <tr key={p.id} className="border-t border-white/10 align-top">
              <td className="py-1.5 text-white">{p.ad}</td>
              <td>
                <input defaultValue={p.unvan ?? ""} placeholder="Katip" onBlur={(e) => e.target.value.trim() !== (p.unvan ?? "") && calistir(() => unvanKaydet(p.id, e.target.value))} className="w-24 rounded border border-white/15 bg-black/20 px-1.5 py-0.5 text-xs text-white" />
              </td>
              <td>
                <input type="date" defaultValue={p.iseGiris ?? ""} onBlur={(e) => e.target.value !== (p.iseGiris ?? "") && calistir(() => iseGirisKaydet(p.id, e.target.value))} className="rounded border border-white/15 bg-black/20 px-1.5 py-0.5 text-xs text-white" />
              </td>
              <td>{gunMetni(p.kazanilan)}</td>
              <td>{p.duzeltme > 0 ? "+" : ""}{gunMetni(p.duzeltme)}</td>
              <td>{gunMetni(p.kullanilan)}</td>
              <td>{gunMetni(p.bekleyen)}</td>
              <td className="font-semibold text-white">{gunMetni(p.kalan)}</td>
              <td><button type="button" className="text-[11px] text-[var(--accent)]" onClick={() => setAcik(acik === p.id ? "" : p.id)}>Hak düzelt</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {acik && (
        <div className="mt-3 rounded-lg border border-white/10 p-3">
          <ul className="mb-2 space-y-0.5 text-[11px] text-white/55">
            {(satirlar.find((p) => p.id === acik)?.duzeltmeler ?? []).map((x) => (
              <li key={x.id}>
                {x.gun > 0 ? "+" : ""}{gunMetni(x.gun)} gün — {x.aciklama}{" "}
                <button type="button" className="text-[#ff7a70]" onClick={() => calistir(() => hakDuzeltmesiIptal(x.id))}>iptal et</button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <input value={gun} onChange={(e) => setGun(e.target.value)} placeholder="Gün (+ / -)" className={`${GIRDI} w-28`} />
            <input value={acik2} onChange={(e) => setAcik2(e.target.value)} placeholder="Açıklama (ör. devreden izin)" className={`${GIRDI} min-w-[200px] flex-1`} />
            <button type="button" disabled={bekliyor} className={BIRINCIL} onClick={() => calistir(() => hakDuzeltmesiEkle(acik, Number(gun.replace(",", ".")), acik2))}>Ekle</button>
          </div>
        </div>
      )}
      <p className="mt-2 text-[11px] text-white/40">Kazanılan hak, işe giriş tarihinden 4857 sayılı Kanun m.53&apos;e göre hesaplanır (1–5 yıl 14, 6–14 yıl 20, 15+ yıl 26 gün). İşe giriş tarihi boşsa hak elle düzeltmeyle girilir.</p>
      {hata && <p className="mt-1 text-xs text-[#ff7a70]">{hata}</p>}
    </div>
  );
}

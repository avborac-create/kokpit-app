"use client";

import { useEffect, useRef, useState } from "react";
import { Alan, Etiket, Girdi, MetinAlani, Secim } from "@/core/ui/form";
import { paraIstendiIsaretle } from "@/modules/dava-dosyasi/lib/hesap-ozeti-actions";
import { EkBelgePaneli } from "@/modules/dava-dosyasi/components/ekonomi/ek-belge-paneli";
import { OdemeHesaplariPaneli } from "@/modules/dava-dosyasi/components/ekonomi/odeme-hesaplari-paneli";
import { hesapBul, type OdemeAyari } from "@/modules/dava-dosyasi/lib/odeme-ayari";

type Grup = { id: string; etiket: string; ayrinti: string; satirlar: { baslik: string; aciklama: string; tutar: number; altSatirlar?: { ad: string; tutar: number }[] }[] };
type Satir = { anahtar: number; grupId: string; dahil: boolean; baslik: string; aciklama: string; tutar: string; altSatirlar?: { ad: string; tutar: number }[] };

const BANKA_ANAHTARI = "kokpit-odeme-talebi-banka";
const para = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function adBicimle(ad: string): string {
  return ad
    .trim()
    .split(/\s+/)
    .map((p) => p.charAt(0).toLocaleUpperCase("tr") + p.slice(1).toLocaleLowerCase("tr"))
    .join(" ");
}

function bugunArti(gun: number) {
  const d = new Date();
  d.setDate(d.getDate() + gun);
  return d.toISOString().slice(0, 10);
}

// PDF'e girecek her sey (gizli satir alanlari, tarih, banka, not, ekler). Dugmeyle yapilan degisiklikler
// formun onChange olayini tetiklemedigi icin "degisti mi" sorusu bu imzayla yanitlanir.
function formImzasi(form: HTMLFormElement) {
  return JSON.stringify(
    Array.from(new FormData(form), ([ad, deger]) =>
      // bos dosya alani her okumada yeni tarih tasir; onu imzaya katma
      deger instanceof File ? [ad, deger.name, deger.size, deger.size ? deger.lastModified : 0] : [ad, deger],
    ),
  );
}

// Solda bolum menusu, sagda yalniz secili bolum. Bolumlerin hepsi sayfada kalir (gizlenir), boylece
// form gonderilirken her alan gider.
const BOLUMLER = [
  { kimlik: "kalem", ad: "Ne için, ne kadar?" },
  { kimlik: "ek", ad: "Ek belgeler" },
  { kimlik: "odeme", ad: "Nasıl ödenecek?" },
  { kimlik: "gonder", ad: "Önizle ve gönder" },
] as const;
type Bolum = (typeof BOLUMLER)[number]["kimlik"];

// "Müvekkil Hesap Özeti" hazırlama formu: satırlar cari hesaplardan gelir,
// istenen satır kapatılır/değiştirilir; çıktı A4 PDF ya da WhatsApp metni.
export function OdemeTalebiFormu({
  musteriId,
  musteriAdi,
  musteriEposta,
  musteriTelefon,
  baslangicSatirlari,
  gruplar,
  dokum: dokumListesi,
  baslangicAyari,
  hesapDuzenleyebilir,
}: {
  musteriId: string;
  musteriAdi: string;
  musteriEposta: string;
  musteriTelefon: string;
  baslangicSatirlari: { baslik: string; aciklama: string; tutar: number; altSatirlar?: { ad: string; tutar: number }[] }[];
  // 2+ dosyasi olan muvekkilde dosya bazli kalemler; yoksa bos (eski, tek parça düzen)
  gruplar: Grup[];
  dokum: { dosyaId: string; tutar: number }[];
  baslangicAyari: OdemeAyari;
  hesapDuzenleyebilir: boolean;
}) {
  const [bolum, setBolum] = useState<Bolum>("kalem");
  const gruplu = gruplar.length >= 2;
  // Hesaba dahil edilecek dosyalar: varsayilan hepsi dahil. Isaretsiz dosyanin kalemleri belgeye, toplama ve masraf dokumune girmez.
  const [seciliGruplar, setSeciliGruplar] = useState<string[]>(() => gruplar.map((g) => g.id));
  const [satirlar, setSatirlar] = useState<Satir[]>(() => {
    const kaynak = gruplu
      ? gruplar.flatMap((g) => g.satirlar.map((s) => ({ ...s, grupId: g.id })))
      : baslangicSatirlari.map((s) => ({ ...s, grupId: "" }));
    return kaynak.map((s, i) => ({
      anahtar: i + 1,
      grupId: s.grupId,
      dahil: true,
      baslik: s.baslik,
      aciklama: s.aciklama,
      tutar: s.tutar.toFixed(2),
      altSatirlar: s.altSatirlar,
    }));
  });
  const grupAktif = (grupId: string) => !gruplu || seciliGruplar.includes(grupId);
  const aktifGruplar = gruplar.filter((g) => seciliGruplar.includes(g.id));
  const dokumKapsami = dokumListesi.filter((m) => !gruplu || seciliGruplar.includes(m.dosyaId));
  const dokumSayisi = dokumKapsami.length;
  const dokumToplami = Math.round(dokumKapsami.reduce((t, m) => t + m.tutar, 0) * 100) / 100;
  const [sonOdeme, setSonOdeme] = useState("");
  const [banka, setBanka] = useState({ hesapSahibi: "", banka: "", iban: "" });
  const [ayar, setAyar] = useState(baslangicAyari);
  const [kaseEkle, setKaseEkle] = useState(true);
  const [kod, setKod] = useState(() => {
    const parcalar = musteriAdi.trim().split(/\s+/);
    const soyad = (parcalar[parcalar.length - 1] ?? "")
      .toLocaleUpperCase("tr")
      .replace(/Ç/g, "C").replace(/Ğ/g, "G").replace(/İ/g, "I").replace(/Ö/g, "O").replace(/Ş/g, "S").replace(/Ü/g, "U");
    return `${soyad}-${new Date().getFullYear()}`;
  });
  const [dokum, setDokum] = useState(dokumListesi.length > 0);
  const [kopyalandi, setKopyalandi] = useState(false);
  const [hitap, setHitap] = useState("");
  const [ekHazir, setEkHazir] = useState(true);
  const [uretiyor, setUretiyor] = useState(false);
  const [hata, setHata] = useState("");
  const [sonuc, setSonuc] = useState<{ url: string; ad: string; boyut: number; dosya: File; kayitId: string; imza: string } | null>(null);
  const [alici, setAlici] = useState(musteriEposta);
  const [epostaAcildi, setEpostaAcildi] = useState(false);
  const [gonderimDurumu, setGonderimDurumu] = useState<{ tur: "ok" | "hata"; metin: string } | null>(null);
  const [waAcildi, setWaAcildi] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const sonucRef = useRef<HTMLElement>(null);
  const paylasilabilir = typeof navigator !== "undefined" && typeof navigator.canShare === "function" && sonuc ? navigator.canShare({ files: [sonuc.dosya] }) : false;

  // Belgeyi sunucuda uretip tarayicida tutar; icerik degismediyse ayni belge yeniden kullanilir (ikinci talep kaydi acilmaz).
  async function pdfHazirla(): Promise<NonNullable<typeof sonuc> | null> {
    if (!formRef.current) return null;
    const imza = formImzasi(formRef.current);
    if (sonuc?.imza === imza) return sonuc;
    setHata("");
    setUretiyor(true);
    try {
      const yanit = await fetch("/api/odeme-talebi", { method: "POST", body: new FormData(formRef.current) });
      if (!yanit.ok) {
        let mesaj = "Belge hazırlanamadı.";
        try {
          mesaj = ((await yanit.json()) as { hata?: string }).hata ?? mesaj;
        } catch {
          // govde JSON degil
        }
        throw new Error(mesaj);
      }
      const blob = await yanit.blob();
      const kodlu = yanit.headers.get("content-disposition")?.match(/filename\*=UTF-8''([^;]+)/)?.[1];
      const ad = kodlu ? decodeURIComponent(kodlu) : "Müv. Hesap Özeti.pdf";
      if (sonuc) URL.revokeObjectURL(sonuc.url);
      const yeniSonuc = { url: URL.createObjectURL(blob), ad, boyut: blob.size, dosya: new File([blob], ad, { type: "application/pdf" }), kayitId: yanit.headers.get("x-hesap-ozeti-id") ?? "", imza };
      setSonuc(yeniSonuc);
      setGonderimDurumu(null);
      setWaAcildi(false);
      setEpostaAcildi(false);
      return yeniSonuc;
    } catch (err) {
      setHata(err instanceof Error ? err.message : "Belge hazırlanamadı.");
      return null;
    } finally {
      setUretiyor(false);
    }
  }

  function otomatikIndir(d: { url: string; ad: string }) {
    const a = document.createElement("a");
    a.href = d.url;
    a.download = d.ad;
    a.click();
  }

  async function belgeUret(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (uretiyor) return;
    const d = await pdfHazirla();
    if (d) {
      otomatikIndir(d);
      setTimeout(() => sonucRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 100);
    }
  }

  // "Belge hazır" kutusundaki Aç / İndir / Paylaş, form degistiyse eski belgeyi vermesin.
  function belgeEskidi() {
    const eski = !!sonuc && !!formRef.current && formImzasi(formRef.current) !== sonuc.imza;
    setHata(eski ? "Formu değiştirdiniz; önceki belge artık güncel değil. “PDF indir” ile yenisini hazırlayın." : "");
    return eski;
  }

  async function paylas() {
    if (!sonuc || belgeEskidi()) return;
    try {
      await navigator.share({ files: [sonuc.dosya], title: "Müvekkil Hesap Özeti" });
    } catch {
      // kullanici vazgecti
    }
  }

  function bugunYerel() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function outlookKonu() {
    return "Müvekkil Hesap Özeti — Eces Hukuk Bürosu";
  }

  function govdeMetni(ad: string) {
    return mesajMetni().replace(/\*/g, "") + "\n\n(Ek: " + ad + ")";
  }

  // Tek tikla: PDF otomatik hazirlanir ve indirilir, Outlook'ta alici/konu/mesaj hazir acilir (PDF'i ek olarak ekleyin).
  async function outlookGonder() {
    if (uretiyor) return;
    const d = await pdfHazirla();
    if (!d) return;
    otomatikIndir(d);
    const a = document.createElement("a");
    a.href = `mailto:${encodeURIComponent(alici.trim())}?subject=${encodeURIComponent(outlookKonu())}&body=${encodeURIComponent(govdeMetni(d.ad))}`;
    a.click();
    setEpostaAcildi(true);
  }

  async function outlookWebGonder() {
    if (uretiyor) return;
    const d = await pdfHazirla();
    if (!d) return;
    otomatikIndir(d);
    window.open(`https://outlook.office.com/mail/deeplink/compose?to=${encodeURIComponent(alici.trim())}&subject=${encodeURIComponent(outlookKonu())}&body=${encodeURIComponent(govdeMetni(d.ad))}`, "_blank", "noopener");
    setEpostaAcildi(true);
  }

  async function epostaIstendiIsaretle() {
    if (!sonuc) return;
    try {
      await paraIstendiIsaretle(sonuc.kayitId, bugunYerel(), "EPOSTA");
      setGonderimDurumu({ tur: "ok", metin: '✓ Talep "İstendi (E-posta)" olarak işaretlendi.' });
      setEpostaAcildi(false);
    } catch (err) {
      setGonderimDurumu({ tur: "hata", metin: err instanceof Error ? err.message : "İşaretlenemedi." });
    }
  }

  function telefonNumarasi() {
    const r = musteriTelefon.replace(/\D/g, "");
    if (r.startsWith("90") && r.length === 12) return r;
    if (r.startsWith("0") && r.length === 11) return `9${r}`;
    if (r.length === 10) return `90${r}`;
    return r;
  }

  async function whatsappGonder() {
    if (uretiyor) return;
    const d = await pdfHazirla();
    if (!d) return;
    otomatikIndir(d);
    window.open(`https://wa.me/${telefonNumarasi()}?text=${encodeURIComponent(mesajMetni())}`, "_blank", "noopener");
    setWaAcildi(true);
  }

  async function whatsappIstendiIsaretle() {
    if (!sonuc) return;
    try {
      await paraIstendiIsaretle(sonuc.kayitId, bugunYerel(), "WHATSAPP");
      setGonderimDurumu({ tur: "ok", metin: '✓ Talep "İstendi (WhatsApp)" olarak işaretlendi.' });
      setWaAcildi(false);
    } catch (err) {
      setGonderimDurumu({ tur: "hata", metin: err instanceof Error ? err.message : "İşaretlenemedi." });
    }
  }

  useEffect(() => {
    const zamanlayici = setTimeout(() => {
      let hatirlanan: typeof banka | null = null;
      try {
        const kayitli = localStorage.getItem(BANKA_ANAHTARI);
        if (kayitli) hatirlanan = JSON.parse(kayitli);
      } catch {
        // tarayici depolamasi yoksa alanlar bos kalir
      }
      // Kayitli hesap varsa guncel bilgisi kullanilir; hatirlanan IBAN listede yoksa oldugu gibi kalir.
      const h = hesapBul(baslangicAyari, hatirlanan?.iban ?? "") ?? (hatirlanan?.iban ? null : baslangicAyari.hesaplar.find((x) => !x.kaldirildi));
      if (h) setBanka({ hesapSahibi: h.hesapSahibi, banka: h.banka, iban: h.iban });
      else if (hatirlanan) setBanka(hatirlanan);
    }, 0);
    return () => clearTimeout(zamanlayici);
  }, [baslangicAyari]);

  function bankaGuncelle(alan: "hesapSahibi" | "banka" | "iban", deger: string) {
    bankaYaz({ ...banka, [alan]: deger });
  }

  function bankaYaz(yeni: typeof banka) {
    setBanka(yeni);
    try {
      localStorage.setItem(BANKA_ANAHTARI, JSON.stringify(yeni));
    } catch {
      // ignore
    }
  }

  const sayi = (t: string) => Number(t.replace(",", ".")) || 0;
  const seciliHesap = hesapBul(ayar, banka.iban);
  const dahilSatirlar = satirlar.filter((s) => grupAktif(s.grupId) && s.dahil && s.baslik.trim() && sayi(s.tutar) !== 0);
  const toplam = dahilSatirlar.reduce((t, s) => t + sayi(s.tutar), 0);

  function guncelle(anahtar: number, yama: Partial<Satir>) {
    setSatirlar((onceki) => onceki.map((s) => (s.anahtar === anahtar ? { ...s, ...yama } : s)));
  }

  function satirEkle(grupId: string) {
    setSatirlar((o) => [...o, { anahtar: Math.max(0, ...o.map((x) => x.anahtar)) + 1, grupId, dahil: true, baslik: "", aciklama: "", tutar: "" }]);
  }

  function mesajMetni() {
    const satirYaz = (s: Satir) => `• ${s.baslik}: ${para.format(sayi(s.tutar))} TL`;
    // Birden fazla dosyada: dosya adi ana baslik, kalemler altinda.
    const satirMetni =
      gruplu && aktifGruplar.length > 1
        ? aktifGruplar
            .map((g) => {
              const gs = dahilSatirlar.filter((s) => s.grupId === g.id);
              return gs.length ? `*${g.etiket}*\n${gs.map(satirYaz).join("\n")}` : "";
            })
            .filter(Boolean)
            .join("\n\n")
        : dahilSatirlar.map(satirYaz).join("\n");
    const tamAd = adBicimle(musteriAdi);
    const selam = hitap ? `${tamAd.split(" ")[0]} ${hitap}` : tamAd;
    const metin =
      `${selam} merhaba, hesap özetinizi iletiyorum.\n\n${satirMetni}\n\n` +
      `*Ödemeniz gereken toplam: ${para.format(toplam)} TL*\n` +
      (sonOdeme ? `Son ödeme tarihi: ${sonOdeme.split("-").reverse().join(".")}\n` : "") +
      (banka.iban ? `\nHesap sahibi: ${banka.hesapSahibi}\nBanka: ${banka.banka}\nIBAN: ${banka.iban}\n` : "") +
      (kod ? `Havale açıklamasına yazınız: ${kod}\n` : "") +
      `\nÖdemeyi gönderdiğinizde bilgi verirseniz süreci başlatalım.\n\nEces Hukuk Bürosu`;
    return metin;
  }

  async function whatsappKopyala() {
    const metin = mesajMetni();
    try {
      await navigator.clipboard.writeText(metin);
      setKopyalandi(true);
      setTimeout(() => setKopyalandi(false), 2000);
    } catch {
      window.prompt("Metni kopyalayın:", metin);
    }
  }

  const kapali = dahilSatirlar.length === 0 || !ekHazir || uretiyor;
  const dugme = "flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-3.5 text-[15px] font-semibold tracking-tight transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40";
  const gonderPaneli = (
    <div className="space-y-2.5">
      <button type="button" onClick={whatsappGonder} disabled={kapali || !telefonNumarasi()} title={telefonNumarasi() ? "" : "Müvekkilin telefonu kayıtlı değil"} className={`${dugme} bg-[#25d366] text-[#06260f] shadow-[0_8px_24px_-10px_rgba(37,211,102,0.7)] hover:brightness-105`}>
        {uretiyor ? "Hazırlanıyor…" : "WhatsApp ile gönder"}
      </button>
      <div className="flex gap-2">
        <button type="button" onClick={outlookGonder} disabled={kapali || !alici.trim()} className={`${dugme} flex-1 bg-[#0a84ff] text-white shadow-[0_8px_24px_-10px_rgba(10,132,255,0.7)] hover:brightness-110`}>
          Outlook ile gönder
        </button>
        <button type="button" onClick={outlookWebGonder} disabled={kapali || !alici.trim()} className={`${dugme} !w-auto border border-white/15 bg-white/[0.06] text-white/85 hover:bg-white/10`} title="Outlook web (tarayıcıda)">
          Web
        </button>
      </div>
      <button type="submit" disabled={kapali} className={`${dugme} border border-white/15 bg-white/[0.06] text-white/90 hover:bg-white/10`}>
        PDF indir
      </button>
      <div className="grid gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3 text-xs text-white/55">
        <label className="flex items-center gap-2">
          <span className="w-16 shrink-0">E-posta</span>
          <input value={alici} onChange={(e) => setAlici(e.target.value)} type="email" placeholder="müvekkil@eposta.com" className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 text-sm text-white outline-none focus:border-[#0a84ff]" />
        </label>
        <p className="flex items-center gap-2"><span className="w-16 shrink-0">WhatsApp</span><span className="text-sm text-white/80">{musteriTelefon || "telefon kayıtlı değil"}</span></p>
        <p className="text-[11px] leading-snug text-white/40">Düğmeye basınca PDF otomatik hazırlanıp indirilir ve seçtiğiniz uygulama hazır mesajla açılır. PDF&apos;i mesaja ek olarak ekleyin.</p>
      </div>
      <button type="button" onClick={whatsappKopyala} disabled={dahilSatirlar.length === 0} className="w-full rounded-xl py-1.5 text-xs font-medium text-[#6db8ff] hover:bg-white/[0.06] disabled:opacity-40">
        {kopyalandi ? "Kopyalandı ✓" : "Mesaj metnini kopyala"}
      </button>
      {(waAcildi || epostaAcildi) && (
        <button type="button" onClick={waAcildi ? whatsappIstendiIsaretle : epostaIstendiIsaretle} className={`${dugme} bg-white text-[#1d1d1f] hover:bg-white/90`}>
          ✓ Gönderdim — &quot;İstendi&quot; olarak işaretle
        </button>
      )}
      {gonderimDurumu && <p className={`px-1 text-sm ${gonderimDurumu.tur === "ok" ? "text-[#32d74b]" : "text-[#ff7a70]"}`}>{gonderimDurumu.metin}</p>}
      {hata && <p className="px-1 text-sm text-[#ff7a70]">{hata}</p>}
    </div>
  );

  const satirKutusu = (s: Satir) => (
                <div key={s.anahtar} className={`p-3 transition-opacity ${s.dahil ? "" : "opacity-40"}`}>
                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={s.dahil}
                      onChange={(e) => guncelle(s.anahtar, { dahil: e.target.checked })}
                      aria-label="Belgeye ekle"
                      className="h-5 w-5 shrink-0 accent-[var(--accent)]"
                    />
                    <div className="min-w-0 flex-1">
                      <Girdi
                        value={s.baslik}
                        onChange={(e) => guncelle(s.anahtar, { baslik: e.target.value })}
                        placeholder="Ne için (ör. Avukatlık ücreti)"
                        className={`font-semibold ${girdiStili}`}
                      />
                    </div>
                    <div className="flex w-36 shrink-0 items-center gap-1.5">
                      <Girdi
                        value={s.tutar}
                        onChange={(e) => guncelle(s.anahtar, { tutar: e.target.value })}
                        inputMode="decimal"
                        placeholder="0,00"
                        aria-label="Tutar (TL)"
                        className={`text-right font-semibold ${girdiStili}`}
                      />
                      <span className="text-xs text-white/40">TL</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSatirlar((o) => o.filter((x) => x.anahtar !== s.anahtar))}
                      className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-lg text-white/40 hover:bg-white/10 hover:text-[#ff7a70]"
                      title="Satırı sil"
                      aria-label="Satırı sil"
                    >
                      ×
                    </button>
                  </div>
                  <div className="mt-1.5 pl-7 pr-10">
                    <Girdi
                      value={s.aciklama}
                      onChange={(e) => guncelle(s.anahtar, { aciklama: e.target.value })}
                      placeholder="Kısa açıklama"
                      className={girdiStili}
                    />
                    {s.altSatirlar?.map((a) => (
                      <p key={a.ad} className="mt-1.5 flex justify-between gap-3 text-xs text-white/55 tabular-nums">
                        <span>{a.ad}</span>
                        <span className="shrink-0">{para.format(a.tutar)} TL</span>
                      </p>
                    ))}
                  </div>
                  {grupAktif(s.grupId) && s.dahil && s.baslik.trim() && sayi(s.tutar) !== 0 && (
                    <>
                      <input type="hidden" name="satirAlt" value={s.altSatirlar ? JSON.stringify(s.altSatirlar) : ""} />
                      <input type="hidden" name="satirGrup" value={s.grupId} />
                      <input type="hidden" name="satirBaslik" value={s.baslik} />
                      <input type="hidden" name="satirAciklama" value={s.aciklama} />
                      <input type="hidden" name="satirTutar" value={s.tutar} />
                    </>
                  )}
                </div>
  );

  const tarihYazi = (iso: string) => (iso ? iso.split("-").reverse().join(".") : "");
  const kart = "rounded-2xl border border-white/[0.08] bg-white/[0.035] p-4 shadow-[0_1px_0_rgba(255,255,255,0.05)_inset] backdrop-blur-xl sm:p-5";
  const baslikStili = "text-lg font-semibold tracking-[-0.01em] text-white";
  const altYazi = "mt-1 text-sm leading-relaxed text-white/50";
  const girdiStili = "!rounded-lg !py-1.5 !text-sm";

  return (
    <form ref={formRef} method="post" action="/api/odeme-talebi" encType="multipart/form-data" onSubmit={belgeUret}>
      <input type="hidden" name="musteriId" value={musteriId} />
      {/* QR/kase degisince belge yeniden hazirlansin */}
      <input type="hidden" name="gorselSurumu" value={ayar.surum} />
      {gruplu && seciliGruplar.map((id) => <input key={id} type="hidden" name="dosyaId" value={id} />)}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-[14rem_minmax(0,1fr)] md:items-start">
        <nav aria-label="Hesap özeti menüsü" className="rounded-2xl border border-white/15 bg-white/[0.06] p-2 shadow-lg shadow-black/20 md:sticky md:top-6">
          {BOLUMLER.map((b) => (
            <button
              key={b.kimlik}
              type="button"
              onClick={() => setBolum(b.kimlik)}
              aria-current={bolum === b.kimlik ? "page" : undefined}
              className={`block w-full rounded-lg px-3 py-2 text-left text-sm font-medium ${bolum === b.kimlik ? "bg-[var(--accent)] text-[#ffffff]" : "text-white/80 hover:bg-white/10"}`}
            >
              {b.ad}
            </button>
          ))}
          <div className="mt-2 border-t border-white/10 px-3 pb-1 pt-2">
            <p className="text-[11px] text-white/50">Toplam</p>
            <p className="text-lg font-semibold tabular-nums text-white">{para.format(toplam)} TL</p>
          </div>
          {bolum !== "gonder" && (
            <button type="button" onClick={() => setBolum("gonder")} className="mt-1 block w-full rounded-xl bg-[var(--accent)] px-3 py-2.5 text-sm font-semibold text-[#ffffff] shadow-md transition hover:brightness-110 active:scale-[0.98]">
              Hesap özetini oluştur →
            </button>
          )}
        </nav>
        <div className="min-w-0 space-y-4">
          {(sonuc || hata) && (
            <section ref={sonucRef} className="rounded-2xl border border-[var(--accent)] bg-[var(--accent-soft)] p-4">
              {hata && <p className="text-sm text-[#ff7a70]">{hata}</p>}
              {sonuc && (
                <div className={hata ? "mt-3" : ""}>
                  <h2 className="text-lg font-semibold text-white">✓ Belge hazır</h2>
                  <p className="mt-1 break-all text-sm text-white/60">
                    {sonuc.ad} · {sonuc.boyut >= 1048576 ? `${(sonuc.boyut / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(sonuc.boyut / 1024))} KB`}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    {/* "Ac" yok: tarayici goruntuleyicisinden kaydedilen belge anlamsiz bir adla iniyor. */}
                    <a href={sonuc.url} download={sonuc.ad} onClick={(e) => belgeEskidi() && e.preventDefault()} className="rounded-full bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[#ffffff] hover:opacity-90">
                      İndir
                    </a>
                    {paylasilabilir && (
                      <button type="button" onClick={paylas} className="rounded-full border border-white/20 bg-white/[0.06] px-5 py-2.5 text-sm font-medium text-white hover:bg-white/10">
                        Paylaş (WhatsApp vb.)
                      </button>
                    )}
                  </div>
                </div>
              )}
            </section>
          )}
          <section className={`${kart} ${bolum === "kalem" ? "" : "hidden"}`}>
            <h2 className={baslikStili}>Ne için, ne kadar?</h2>
            <p className={altYazi}>
              İstemediğiniz satırın işaretini kaldırın. Yalnız avans isteyecekseniz “Ödediğiniz” dahil diğer satırları kapatın.
            </p>
            {gruplu && (
              <fieldset className="mt-5 rounded-2xl border border-white/10 bg-black/10 p-3">
                <legend className="px-1 text-sm font-semibold text-white">Hesaba dahil edilecek dosyalar</legend>
                <p className="mb-2 text-xs text-white/50">
                  İşaretli dosyalar hesap özetinde dosya başlığı altında ayrı ayrı gösterilir; işaretini kaldırdığınız dosya belgeye ve toplama girmez.
                </p>
                <div className="space-y-1">
                  {gruplar.map((g) => {
                    const secili = seciliGruplar.includes(g.id);
                    const gToplam = satirlar.filter((s) => s.grupId === g.id && s.dahil && sayi(s.tutar) !== 0).reduce((n, s) => n + sayi(s.tutar), 0);
                    return (
                      <label key={g.id} className={`flex cursor-pointer items-start gap-3 rounded-xl px-2 py-2 hover:bg-white/[0.05] ${secili ? "" : "opacity-50"}`}>
                        <input
                          type="checkbox"
                          checked={secili}
                          onChange={(e) => setSeciliGruplar((o) => (e.target.checked ? [...o, g.id] : o.filter((x) => x !== g.id)))}
                          className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--accent)]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-white">{g.etiket}</span>
                          {g.ayrinti && <span className="block text-xs text-white/50">{g.ayrinti}</span>}
                        </span>
                        <span className="shrink-0 text-sm tabular-nums text-white/70">{g.satirlar.length === 0 ? "Bakiye yok" : `${para.format(gToplam)} TL`}</span>
                      </label>
                    );
                  })}
                </div>
                {seciliGruplar.length === 0 && <p className="mt-2 text-xs text-[#ff7a70]">En az bir dosya işaretleyin.</p>}
              </fieldset>
            )}
            <div className="mt-5 divide-y divide-white/[0.08] overflow-hidden rounded-2xl border border-white/10 bg-black/10">
              {gruplu
                ? gruplar.filter((g) => seciliGruplar.includes(g.id)).map((g) => (
                    <div key={g.id}>
                      <div className="bg-white/[0.05] px-3 py-2">
                        <p className="text-sm font-semibold text-white">{g.etiket}</p>
                        {g.ayrinti && <p className="text-xs text-white/50">{g.ayrinti}</p>}
                      </div>
                      <div className="divide-y divide-white/[0.08]">{satirlar.filter((s) => s.grupId === g.id).map(satirKutusu)}</div>
                      <button type="button" onClick={() => satirEkle(g.id)} className="px-3 py-2 text-xs font-medium text-[#6db8ff] hover:underline">
                        ＋ Bu dosyaya satır ekle
                      </button>
                    </div>
                  ))
                : satirlar.map(satirKutusu)}
            </div>
            {!gruplu && (
              <button
                type="button"
                onClick={() => satirEkle("")}
                className="mt-3 rounded-full px-3 py-2 text-sm font-medium text-[#6db8ff] hover:bg-white/[0.06]"
              >
                ＋ Satır ekle
              </button>
            )}
            {dokumSayisi > 0 && (
              <label className="mt-3 flex cursor-pointer items-center gap-3 rounded-2xl bg-white/[0.04] px-4 py-3 text-sm text-white/80">
                <input type="checkbox" name="dokum" value="1" checked={dokum} onChange={(e) => setDokum(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
                <span>
                  Masraf dökümünü de ekle
                  <span className="block text-xs text-white/45">
                    {dokumSayisi} kalem · toplam {para.format(dokumToplami)} TL
                  </span>
                </span>
              </label>
            )}
          </section>

          <section className={`${kart} ${bolum === "ek" ? "" : "hidden"}`}>
            <h2 className={baslikStili}>Ek belgeler</h2>
            <p className={altYazi}>
              Dekont, makbuz, tebligat gibi belgeleri sürükleyip bırakın; müvekkil hesap özetinin sonuna EK-1, EK-2… olarak eklenir. İsteğe bağlıdır.
            </p>
            <div className="mt-5">
              <EkBelgePaneli onDurum={(d) => setEkHazir(d.hazir)} />
            </div>
          </section>

          <section className={`${kart} ${bolum === "odeme" ? "" : "hidden"}`}>
            <h2 className={baslikStili}>Nasıl ödenecek?</h2>
            <p className={altYazi}>Kayıtlı hesaplardan birini seçin ya da bilgileri yazıp kaydedin.</p>
            <div className="mt-5">
              <OdemeHesaplariPaneli ayar={ayar} onAyar={setAyar} banka={banka} onBanka={bankaYaz} duzenleyebilir={hesapDuzenleyebilir} />
              {ayar.kase && (
                <label className="mt-3 flex cursor-pointer items-center gap-3 rounded-2xl bg-white/[0.04] px-4 py-3 text-sm text-white/80">
                  <input type="checkbox" name="kase" value="1" checked={kaseEkle} onChange={(e) => setKaseEkle(e.target.checked)} className="h-5 w-5 accent-[var(--accent)]" />
                  Belgeye kaşe/imza ekle
                </label>
              )}
            </div>
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Alan>
                <Etiket htmlFor="sonOdemeTarihi">Son ödeme tarihi (isteğe bağlı)</Etiket>
                <Girdi id="sonOdemeTarihi" name="sonOdemeTarihi" type="date" value={sonOdeme} onChange={(e) => setSonOdeme(e.target.value)} className={girdiStili} />
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                  {[7, 15, 30].map((gun) => (
                    <button
                      key={gun}
                      type="button"
                      onClick={() => setSonOdeme(bugunArti(gun))}
                      className="rounded-full border border-white/15 px-2.5 py-1 text-white/70 hover:bg-white/10"
                    >
                      {gun} gün
                    </button>
                  ))}
                  {sonOdeme && (
                    <button type="button" onClick={() => setSonOdeme("")} className="rounded-full px-2.5 py-1 text-[#ff7a70] hover:bg-white/10">
                      Tarihi kaldır
                    </button>
                  )}
                </div>
              </Alan>
              <Alan>
                <Etiket htmlFor="hitap">Hitap</Etiket>
                <Secim id="hitap" name="hitap" value={hitap} onChange={(e) => setHitap(e.target.value)} className={girdiStili}>
                  <option value="">Yalnızca ad soyad</option>
                  <option value="Bey">Bey</option>
                  <option value="Hanım">Hanım</option>
                </Secim>
              </Alan>
              <Alan>
                <Etiket htmlFor="hesapSahibi">Hesap sahibi</Etiket>
                <Girdi id="hesapSahibi" name="hesapSahibi" value={banka.hesapSahibi} onChange={(e) => bankaGuncelle("hesapSahibi", e.target.value)} className={girdiStili} />
              </Alan>
              <Alan>
                <Etiket htmlFor="banka">Banka</Etiket>
                <Girdi id="banka" name="banka" value={banka.banka} onChange={(e) => bankaGuncelle("banka", e.target.value)} className={girdiStili} />
              </Alan>
              <div className="sm:col-span-2">
                <Alan>
                  <Etiket htmlFor="iban">IBAN</Etiket>
                  <Girdi id="iban" name="iban" value={banka.iban} onChange={(e) => bankaGuncelle("iban", e.target.value)} placeholder="TR00 0000 0000 0000 0000 0000 00" className={girdiStili} />
                </Alan>
              </div>
              <div className="sm:col-span-2">
                <Alan>
                  <Etiket htmlFor="aciklamaKodu">Havale açıklamasına yazılacak</Etiket>
                  <Girdi id="aciklamaKodu" name="aciklamaKodu" value={kod} onChange={(e) => setKod(e.target.value)} className={girdiStili} />
                </Alan>
              </div>
              <div className="sm:col-span-2">
                <Alan>
                  <Etiket htmlFor="not">Müvekkile not (isteğe bağlı)</Etiket>
                  <MetinAlani id="not" name="not" rows={2} placeholder="ör. Duruşma öncesi ödemenizi rica ederiz." className="!rounded-xl" />
                </Alan>
              </div>
            </div>
          </section>

          <section className={`${bolum === "gonder" ? "grid" : "hidden"} grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start`}>
          <div className="overflow-hidden rounded-3xl border border-white/10 bg-[#ffffff] text-[#1d1d1f] shadow-[0_20px_60px_-20px_rgba(0,0,0,0.6)]">
            <div className="px-6 pb-2 pt-6">
              <p className="text-[10px] font-semibold tracking-[0.14em] text-[#6e6e73]">ECES HUKUK BÜROSU</p>
              <p className="text-xl font-bold leading-tight">Müvekkil Hesap Özeti</p>
              <p className="mt-2 text-xs text-[#6e6e73]">
                Sayın {adBicimle(musteriAdi)}
                {hitap ? ` ${hitap}` : ""}
              </p>
            </div>
            <div className="px-6 py-4">
              {dahilSatirlar.length === 0 && <p className="py-3 text-xs text-[#6e6e73]">Henüz satır yok.</p>}
              {(() => {
                const sirali = (liste: Satir[]) => [...liste].sort((a, b) => Number(sayi(a.tutar) < 0) - Number(sayi(b.tutar) < 0));
                const satirOnizleme = (x: Satir) => (
                  <div key={x.anahtar} className="border-t border-[#d2d2d7] py-2">
                    <div className="flex items-start justify-between gap-3 text-xs font-bold">
                      <p className="min-w-0">{x.baslik}</p>
                      <p className={`shrink-0 tabular-nums ${sayi(x.tutar) < 0 ? "text-[#1e8e3e]" : ""}`}>{para.format(sayi(x.tutar))} TL</p>
                    </div>
                    {x.aciklama && <p className="text-[10px] text-[#6e6e73]">{x.aciklama}</p>}
                    {x.altSatirlar?.map((a) => (
                      <div key={a.ad} className="mt-0.5 flex justify-between gap-3 pl-2 text-[10px] text-[#6e6e73] tabular-nums">
                        <p className="min-w-0">{a.ad}</p>
                        <p className="shrink-0">{para.format(a.tutar)}</p>
                      </div>
                    ))}
                  </div>
                );
                if (!gruplu || aktifGruplar.length < 2) {
                  const tek = gruplu ? aktifGruplar[0] : undefined;
                  return (
                    <>
                      {tek && <p className="pb-1 text-[10px] text-[#6e6e73]">Dosya: {tek.etiket}</p>}
                      {sirali(dahilSatirlar).map(satirOnizleme)}
                    </>
                  );
                }
                return aktifGruplar.map((g) => {
                  const gs = dahilSatirlar.filter((s) => s.grupId === g.id);
                  if (gs.length === 0) return null;
                  const gToplam = gs.reduce((n, s) => n + sayi(s.tutar), 0);
                  return (
                    <div key={g.id} className="mt-2">
                      <div className="rounded-lg bg-[#f5f5f7] px-2 py-1.5">
                        <p className="text-xs font-bold">{g.etiket}</p>
                        {g.ayrinti && <p className="text-[10px] text-[#6e6e73]">{g.ayrinti}</p>}
                      </div>
                      {sirali(gs).map(satirOnizleme)}
                      <div className="flex justify-between border-t border-[#d2d2d7] px-2 py-1.5 text-xs font-bold">
                        <p>Dosya toplamı</p>
                        <p className="tabular-nums">{para.format(gToplam)} TL</p>
                      </div>
                    </div>
                  );
                });
              })()}
              <div className="rounded-xl bg-[#f5f5f7] px-3 py-3">
                <p className="text-[11px] text-[#6e6e73]">Ödemeniz gereken</p>
                <p className="text-2xl font-bold tracking-tight">{para.format(toplam)} TL</p>
                {sonOdeme && <p className="mt-1 text-xs font-semibold text-[#0071e3]">Son ödeme tarihi: {tarihYazi(sonOdeme)}</p>}
              </div>
              {banka.iban && (
                <div className="mt-3 rounded-xl border border-[#d2d2d7] p-3 text-[11px]">
                  <p className="mb-1 font-bold">Nasıl ödeyebilirsiniz?</p>
                  <p className="text-[#6e6e73]">{banka.hesapSahibi}</p>
                  <p className="font-semibold">{banka.iban}</p>
                  {kod && <p className="mt-1 font-semibold text-[#0071e3]">Açıklamaya yazın: {kod}</p>}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {seciliHesap?.qr && <img src={seciliHesap.qr} alt="QR" className="mt-2 h-20 w-20 object-contain" />}
                </div>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {ayar.kase && kaseEkle && <img src={ayar.kase} alt="Kaşe / imza" className="ml-auto mt-3 h-16 object-contain" />}
            </div>
          </div>
          <div>{gonderPaneli}</div>
          </section>
        </div>
      </div>
    </form>
  );
}

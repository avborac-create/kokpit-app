"use client";

import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Alan, Etiket, Girdi, Secim } from "@/core/ui/form";
import { ParaGirdisi } from "@/core/ui/para-girdisi";
import { Dugme } from "@/core/ui/button";
import { satirGuncelle, virmanDuzenleBilgisi } from "@/modules/dava-dosyasi/lib/cari-sistem-actions";
import type { SatirDuzenleme } from "@/modules/dava-dosyasi/lib/cari-sistem";

const para0 = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });

// Defter satirinda "Duzenle": baska sayfaya gitmeden ayni ekranda pencere acar.
export function YerindeDuzenle({
  duzenle,
  yontemler,
  virman,
  satirDosyaId,
  virmanKalan,
}: {
  duzenle: SatirDuzenleme;
  yontemler?: { id: string; etiket: string }[];
  virman?: { eylem: (formData: FormData) => void | Promise<void>; eylemSonuclu: (formData: FormData) => Promise<{ hata?: string }>; dagit: (tahsilatId: string, tarih: string, satirlar: { hedefHesapId: string; tutar: number }[], dosyaId?: string) => Promise<{ hata?: string }>; hedefler: { id: string; etiket: string; acik?: number; avansEksisi?: number }[]; kapsamDosyaId: string };
  satirDosyaId?: string;
  // Bu odemeden kismi virman yapildiysa kalan tutar (hizli virman onerisi)
  virmanKalan?: number;
}) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [beklemede, baslat] = useTransition();
  const [virmanModu, setVirmanModu] = useState(false);
  // "Virman yap" dugmesi ayni pencereyi acar; para once Avans gibi hesaba ayrilmak uzere onerilir.
  const [virmanAdi, setVirmanAdi] = useState<"Mahsup" | "Virman">("Mahsup");
  const [hizliKalan, setHizliKalan] = useState(false);
  const [dagilim, setDagilim] = useState<Record<string, string>>({});
  const [dagitTarih, setDagitTarih] = useState(duzenle.tarih);
  const virmanMi = duzenle.tip === "virman";
  // "Hedefi değiştir" kısayolu: yalnızca hedef hesap seçtirir; tarih/tutar/not aynen kalır.
  const [hedefOdak, setHedefOdak] = useState(false);
  const [hedefBilgisi, setHedefBilgisi] = useState<{ hedefId: string | null; hedefler: { id: string; etiket: string }[] } | null>(null);

  function ac() {
    setAcik(true);
    if (virmanMi) void virmanDuzenleBilgisi(duzenle.id).then(setHedefBilgisi).catch(() => setHedefBilgisi(null));
  }

  function kaydet(formData: FormData) {
    setHata(null);
    baslat(async () => {
      const sonuc = await satirGuncelle(duzenle.tip, duzenle.id, formData);
      if (sonuc.hata) {
        setHata(sonuc.hata);
        return;
      }
      setAcik(false);
      setHedefOdak(false);
      router.refresh();
    });
  }

  const dagitilacak = virmanKalan && virmanKalan > 0.001 ? virmanKalan : duzenle.tutar;
  const sayiAl = (v: string | undefined) => {
    const n = Number(String(v ?? "").replace(/\./g, "").replace(",", "."));
    return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : 0;
  };
  const dagitilan = Math.round(Object.values(dagilim).reduce((t, v) => t + sayiAl(v), 0) * 100) / 100;
  const artan = Math.round((dagitilacak - dagitilan) * 100) / 100;
  const avansHedefi = virman?.hedefler.find((h) => /avans/i.test(h.etiket))?.id ?? "";

  // Pencere acilirken para otomatik bolunur: once borcu acik hesaplar, artan Avans'a (varsa).
  function oneriHazirla(adi: "Mahsup" | "Virman" = "Mahsup") {
    setVirmanAdi(adi);
    const oneri: Record<string, string> = {};
    if (adi === "Virman" && avansHedefi) {
      oneri[avansHedefi] = String(dagitilacak).replace(".", ",");
      setDagilim(oneri);
      setDagitTarih(duzenle.tarih);
      return;
    }
    let kalan = dagitilacak;
    for (const h of virman?.hedefler ?? []) {
      if (kalan <= 0.001) break;
      if (!h.acik || h.acik <= 0.001) continue;
      const pay = Math.min(h.acik, kalan);
      oneri[h.id] = String(pay).replace(".", ",");
      kalan = Math.round((kalan - pay) * 100) / 100;
    }
    if (kalan > 0.001 && avansHedefi) oneri[avansHedefi] = String(kalan).replace(".", ",");
    setDagilim(oneri);
    setDagitTarih(duzenle.tarih);
  }

  function dagit() {
    setHata(null);
    const satirlar = Object.entries(dagilim)
      .map(([hedefHesapId, v]) => ({ hedefHesapId, tutar: sayiAl(v) }))
      .filter((x) => x.tutar > 0);
    baslat(async () => {
      const sonuc = await virman?.dagit(duzenle.id, dagitTarih, satirlar, satirDosyaId);
      if (sonuc?.hata) {
        setHata(sonuc.hata);
        return;
      }
      setVirmanModu(false);
      setHizliKalan(false);
      setAcik(false);
      router.refresh();
    });
  }

  const virmanYapilabilir = Boolean(virman && !virmanMi && yontemler && (virmanKalan === undefined || virmanKalan > 0.001));

  return (
    <>
      <button type="button" onClick={ac} className="text-xs text-[#6db8ff] hover:underline">
        Düzenle
      </button>
      {virman && !virmanMi && virmanKalan !== undefined && virmanKalan > 0.001 && (
        <button
          type="button"
          onClick={() => {
            setHata(null);
            setHizliKalan(true);
            oneriHazirla();
            setVirmanModu(true);
            setAcik(true);
          }}
          title="Bu paradan henüz mahsup/virman yapılmamış kısım var; tutarı seçip bir hesaba ayırın"
          className="whitespace-nowrap rounded-md bg-[#6db8ff]/15 px-1.5 py-0.5 text-[11px] text-[#6db8ff] hover:bg-[#6db8ff]/25"
        >
          Mahsup yap
        </button>
      )}
      {virman && !virmanMi && virmanKalan !== undefined && virmanKalan > 0.001 && (
        <button
          type="button"
          onClick={() => {
            setHata(null);
            setHizliKalan(true);
            oneriHazirla("Virman");
            setVirmanModu(true);
            setAcik(true);
          }}
          title="Bu paradan henüz virman yapılmamış kısmı bir hesaba (ör. Avans) aktarın"
          className="whitespace-nowrap rounded-md bg-[#6db8ff]/15 px-1.5 py-0.5 text-[11px] text-[#6db8ff] hover:bg-[#6db8ff]/25"
        >
          Virman yap
        </button>
      )}
      {acik &&
        createPortal(
          <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4" onClick={() => { setAcik(false); setVirmanModu(false); setHizliKalan(false); setHedefOdak(false); }}>
            {virmanModu && virman ? (
              <form action={dagit} className="popover w-full max-w-lg rounded-2xl p-5" onClick={(e) => e.stopPropagation()}>
                <h3 className="mb-1 text-base font-semibold text-white">⇄ {virmanAdi} yap</h3>
                <p className="mb-3 text-xs text-white/45">
                  Dağıtılacak: <b className="text-white">{para0.format(dagitilacak)}</b>. Borcu açık hesaplara otomatik bölündü; tutarları değiştirebilir, boş bırakabilirsiniz.
                  Borç hesabına ayrılan tutar <b>MAHSUP</b>, Avans gibi hesaba ayrılan <b>VİRMAN</b> yazılır.
                </p>
                <div className="mb-3 max-h-64 space-y-1.5 overflow-y-auto">
                  {(virman?.hedefler ?? []).map((h) => (
                    <div key={h.id} className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-sm text-white/85">
                        {h.etiket}
                        {h.acik ? <span className="ml-1 text-[11px] text-[#ffd08a]">açık borç {para0.format(h.acik)}</span> : null}
                        {h.avansEksisi ? (
                          <span className="ml-1 text-[11px] text-[#ffd08a]" title="Bekleyen harcama avansı aşıyor; bu tutar Harcama'nın açık borcuyla aynıdır, ayrıca borç sayılmaz">
                            avans açığı {para0.format(h.avansEksisi)}
                          </span>
                        ) : null}
                      </span>
                      <input
                        inputMode="decimal"
                        value={dagilim[h.id] ?? ""}
                        onChange={(e) => setDagilim((d) => ({ ...d, [h.id]: e.target.value }))}
                        placeholder="0,00"
                        aria-label={`${h.etiket} tutarı`}
                        className="w-28 rounded-lg border border-white/15 bg-white/[0.05] px-2 py-1.5 text-right text-sm tabular-nums text-white"
                      />
                    </div>
                  ))}
                </div>
                <div className="mb-3 flex items-center justify-between text-sm">
                  <span className={artan < -0.001 ? "text-[#ff7a70]" : "text-white/60"}>
                    {artan < -0.001 ? `Fazla: ${para0.format(-artan)}` : artan > 0.001 ? `Dağıtılmadan kalacak: ${para0.format(artan)}` : "Tamamı dağıtıldı"}
                  </span>
                  <input type="date" value={dagitTarih} onChange={(e) => setDagitTarih(e.target.value)} aria-label="Tarih" className="rounded-lg border border-white/15 bg-white/[0.05] px-2 py-1 text-sm text-white" />
                </div>
                {hata && <p className="mb-3 text-sm text-[#ff7a70]">{hata}</p>}
                <div className="flex justify-end gap-2">
                  <Dugme type="button" varyant="ikincil" onClick={() => { setVirmanModu(false); if (hizliKalan) { setHizliKalan(false); setAcik(false); } }}>
                    {hizliKalan ? "Vazgeç" : "Geri"}
                  </Dugme>
                  <Dugme type="submit" disabled={beklemede || artan < -0.001 || dagitilan <= 0}>
                    {beklemede ? "Kaydediliyor…" : `${virmanAdi} yap`}
                  </Dugme>
                </div>
              </form>
            ) : (
            <form
              action={kaydet}
              className="popover w-full max-w-md rounded-2xl p-5"
              onClick={(e) => e.stopPropagation()}
            >
              <h3 className="mb-1 text-base font-semibold text-white">{hedefOdak ? "Hedef Hesabı Değiştir" : virmanMi ? "Mahsubu Düzenle" : "Kaydı Düzenle"}</h3>
              <p className="mb-4 text-xs text-white/45">
                {hedefOdak
                  ? "Para yanlış hesaba aktarıldıysa doğru hesabı seçin. Tutar ve tarih değişmez; kayıt silinmez, değişiklik işlem günlüğüne yazılır."
                  : virmanMi
                  ? "Hedef hesap, tarih, tutar ve not, mahsubun iki tarafındaki kayıtta birlikte değişir. Para Trafiği eksiye düşemez."
                  : "Tarih, tutar, açıklama, ödeme şekli ve para kaynağı düzeltilebilir. Para Trafiği, mahsupla kullanılmış tutarın altına indirilemez."}
              </p>
              {virmanMi && hedefBilgisi && hedefBilgisi.hedefId && (
                <Alan>
                  <Etiket htmlFor="yd-hedef">Hedef Hesap</Etiket>
                  <Secim id="yd-hedef" name="hedefHesapId" defaultValue={hedefBilgisi.hedefId}>
                    {hedefBilgisi.hedefler.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.etiket}
                      </option>
                    ))}
                  </Secim>
                </Alan>
              )}
              {hedefOdak ? (
                <>
                  <input type="hidden" name="tarih" value={duzenle.tarih} />
                  <input type="hidden" name="tutar" value={String(duzenle.tutar)} />
                </>
              ) : (
                <>
                  <Alan>
                    <Etiket htmlFor="yd-tarih">Tarih</Etiket>
                    <Girdi id="yd-tarih" name="tarih" type="date" required defaultValue={duzenle.tarih} />
                  </Alan>
                  <Alan>
                    <Etiket htmlFor="yd-tutar">Tutar</Etiket>
                    <ParaGirdisi id="yd-tutar" name="tutar" required defaultValue={duzenle.tutar} />
                  </Alan>
                  <Alan>
                    <Etiket htmlFor="yd-aciklama">{virmanMi ? "Not (mahsup açıklamasına eklenir)" : "Açıklama"}</Etiket>
                    <Girdi id="yd-aciklama" name="aciklama" defaultValue={duzenle.aciklama} />
                  </Alan>
                </>
              )}
              {!virmanMi && yontemler && (
                <Alan>
                  <Etiket htmlFor="yd-yontem">Ödeme Şekli</Etiket>
                  <Secim id="yd-yontem" name="yontemId" defaultValue={duzenle.yontemId ?? ""}>
                    <option value="">Belirtilmedi</option>
                    {yontemler.map((y) => (
                      <option key={y.id} value={y.id}>
                        {y.etiket}
                      </option>
                    ))}
                  </Secim>
                </Alan>
              )}
              {!virmanMi && yontemler && (
                <label className="mb-3 flex cursor-pointer items-center gap-2 text-sm text-white/85">
                  <input type="hidden" name="borcludanForm" value="1" />
                  <input type="checkbox" name="borcludan" value="1" defaultChecked={duzenle.borcludan} className="h-4 w-4 accent-[var(--accent)]" />
                  Para karşı taraftan geldi
                </label>
              )}
              {hata && <p className="mb-3 text-sm text-[#ff7a70]">{hata}</p>}
              <div className="flex justify-end gap-2">
                {virmanYapilabilir && (
                  <Dugme type="button" varyant="ikincil" onClick={() => { setHata(null); oneriHazirla(); setVirmanModu(true); }}>
                    ⇄ Mahsup yap
                  </Dugme>
                )}
                {virmanYapilabilir && (
                  <Dugme type="button" varyant="ikincil" onClick={() => { setHata(null); oneriHazirla("Virman"); setVirmanModu(true); }}>
                    ⇄ Virman yap
                  </Dugme>
                )}
                <Dugme type="button" varyant="ikincil" onClick={() => { setAcik(false); setHedefOdak(false); }}>
                  Vazgeç
                </Dugme>
                <Dugme type="submit" disabled={beklemede}>
                  {beklemede ? "Kaydediliyor…" : "Kaydet"}
                </Dugme>
              </div>
            </form>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}

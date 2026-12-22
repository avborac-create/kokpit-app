"use client";

import { useState, useTransition } from "react";
import {
  genelAlanDegeriYaz,
  genelAlanEkle,
  genelAlanGuncelle,
  genelAlanYerDegistir,
  genelPanelEkle,
  genelPanelGuncelle,
  genelPanelYerDegistir,
} from "@/modules/dava-dosyasi/lib/genel-yapboz-actions";

export type OzelAlan = { id: string; ad: string; veriTuru: string; zorunluluk: "ISTEGE_BAGLI" | "ENGELLER" | "GOREV"; gizli: boolean; deger: string; secenekler: string[] };
export type OzelPanel = { id: string; ad: string; gizli: boolean; alanlar: OzelAlan[] };

const ZORUNLULUK_ETIKETI: Record<OzelAlan["zorunluluk"], string> = {
  ISTEGE_BAGLI: "İsteğe bağlı",
  ENGELLER: "Zorunlu · ilerlemeyi engeller",
  GOREV: "Zorunlu · görev panosuna gönderir",
};
const TUR_ETIKETI: Record<string, string> = { metin: "Yazı", uzun: "Uzun yazı", tarih: "Tarih", sayi: "Sayı", tutar: "Tutar", evethayir: "Evet/Hayır", liste: "Seçenek listesi" };
const secenekAyir = (metin: string) => metin.split(",").map((x) => x.trim()).filter(Boolean);

const girdi = "w-full rounded-lg border border-white/15 bg-black/20 px-3 py-2 text-sm text-white placeholder:text-white/35";

// Genel ekranın yapboz (özel) panelleri: yönetici "Paneli düzenle" ile panel/alan ekler, adlandırır, gizler, sıralar,
// alanın zorunluluğunu seçer; herkes alan değerini yazar. Hiçbir şey silinmez (gizlenir); her işlem geri alınabilir ve izlidir.
export function GenelOzelPaneller({
  dosyaId,
  turKodu,
  yonetici,
  paneller,
}: {
  dosyaId: string;
  turKodu: string | null;
  yonetici: boolean;
  paneller: OzelPanel[];
}) {
  const [duz, setDuz] = useState(false);
  const [bekle, basla] = useTransition();
  const [mesaj, setMesaj] = useState<{ yazi: string; geri?: () => Promise<unknown> } | null>(null);
  const [yeniPanel, setYeniPanel] = useState("");
  const [alanFormu, setAlanFormu] = useState<{ panelId: string; ad: string; tur: string; z: OzelAlan["zorunluluk"]; secenekler: string } | null>(null);

  const calistir = (yazi: string, is: () => Promise<{ ok: boolean; hata?: string }>, geri?: () => Promise<unknown>) =>
    basla(async () => {
      const s = await is();
      setMesaj(s.ok ? { yazi, geri } : { yazi: s.hata ?? "İşlem yapılamadı." });
    });

  const gorunen = duz ? paneller : paneller.filter((p) => !p.gizli);
  if (!yonetici && gorunen.length === 0) return null;

  return (
    <section aria-label="Özel paneller" className="flex flex-col gap-3">
      {yonetici && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-white/50">Özel paneller: ekranı kendiniz düzenleyebilirsiniz.</p>
          <button
            type="button"
            onClick={() => setDuz((v) => !v)}
            className={`min-h-9 rounded-lg px-3 text-sm ${duz ? "bg-sky-400 font-semibold text-[#06202e]" : "border border-white/15 text-white/80 hover:bg-white/10"}`}
          >
            {duz ? "✓ Düzenlemeyi bitir" : "✎ Paneli düzenle"}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {gorunen.map((p, i) => (
          <div key={p.id} className={`glass flex min-h-[10rem] flex-col rounded-2xl p-3 ${duz ? "border border-dashed border-sky-400/60" : ""} ${p.gizli ? "opacity-50" : ""}`}>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">{p.ad}{p.gizli && <span className="ml-2 text-xs font-normal text-white/50">(gizli)</span>}</h3>
              {duz && (
                <span className="flex flex-wrap gap-1">
                  <button type="button" disabled={bekle || i === 0} onClick={() => calistir("Panel yukarı alındı.", () => genelPanelYerDegistir(p.id, gorunen[i - 1].id), () => genelPanelYerDegistir(p.id, gorunen[i - 1].id))} className="min-h-8 rounded-md border border-white/15 px-2 text-xs disabled:opacity-30">▲</button>
                  <button type="button" disabled={bekle || i === gorunen.length - 1} onClick={() => calistir("Panel aşağı alındı.", () => genelPanelYerDegistir(p.id, gorunen[i + 1].id), () => genelPanelYerDegistir(p.id, gorunen[i + 1].id))} className="min-h-8 rounded-md border border-white/15 px-2 text-xs disabled:opacity-30">▼</button>
                  <button
                    type="button"
                    disabled={bekle}
                    onClick={() => {
                      const yeni = window.prompt("Panelin yeni adı (yalnız başlık değişir):", p.ad);
                      if (yeni && yeni.trim() !== p.ad) calistir("Panel adı değişti.", () => genelPanelGuncelle(p.id, { ad: yeni }), () => genelPanelGuncelle(p.id, { ad: p.ad }));
                    }}
                    className="min-h-8 rounded-md border border-white/15 px-2 text-xs"
                  >
                    Ad
                  </button>
                  <button type="button" disabled={bekle} onClick={() => calistir(p.gizli ? "Panel gösterildi." : "Panel gizlendi (silinmedi).", () => genelPanelGuncelle(p.id, { gizli: !p.gizli }), () => genelPanelGuncelle(p.id, { gizli: p.gizli }))} className="min-h-8 rounded-md border border-white/15 px-2 text-xs">
                    {p.gizli ? "Göster" : "Gizle"}
                  </button>
                  <button type="button" onClick={() => setAlanFormu({ panelId: p.id, ad: "", tur: "metin", z: "ISTEGE_BAGLI", secenekler: "" })} className="min-h-8 rounded-md border border-white/15 px-2 text-xs">+ Alan</button>
                </span>
              )}
            </div>

            <div className="flex flex-1 flex-col gap-2">
              {p.alanlar.filter((a) => duz || !a.gizli).map((a, j, liste) => (
                <AlanSatiri key={a.id} alan={a} oncekiId={liste[j - 1]?.id} sonrakiId={liste[j + 1]?.id} dosyaId={dosyaId} duz={duz} bekle={bekle} calistir={calistir} setMesaj={setMesaj} />
              ))}
              {p.alanlar.length === 0 && <p className="text-sm text-white/40">Bu panelde henüz alan yok.{duz ? " “+ Alan” ile ekleyin." : ""}</p>}
            </div>

            {alanFormu?.panelId === p.id && (
              <div className="mt-3 flex flex-col gap-2 rounded-xl border border-white/15 bg-black/20 p-3">
                <input className={girdi} placeholder="Alan başlığı" value={alanFormu.ad} onChange={(e) => setAlanFormu({ ...alanFormu, ad: e.target.value })} />
                <select className={girdi} value={alanFormu.tur} onChange={(e) => setAlanFormu({ ...alanFormu, tur: e.target.value })}>
                  {Object.entries(TUR_ETIKETI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <select className={girdi} value={alanFormu.z} onChange={(e) => setAlanFormu({ ...alanFormu, z: e.target.value as OzelAlan["zorunluluk"] })}>
                  {Object.entries(ZORUNLULUK_ETIKETI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                {alanFormu.tur === "liste" && (
                  <input className={girdi} placeholder="Seçenekler, virgülle: Evet, Hayır, Beklemede" value={alanFormu.secenekler} onChange={(e) => setAlanFormu({ ...alanFormu, secenekler: e.target.value })} />
                )}
                <div className="flex gap-2">
                  <button type="button" disabled={bekle || !alanFormu.ad.trim()} onClick={() => { const f = alanFormu; setAlanFormu(null); calistir("Alan eklendi.", () => genelAlanEkle(f.panelId, f.ad, f.tur, f.z, secenekAyir(f.secenekler))); }} className="min-h-9 rounded-lg bg-sky-400 px-3 text-sm font-semibold text-[#06202e] disabled:opacity-40">Ekle</button>
                  <button type="button" onClick={() => setAlanFormu(null)} className="min-h-9 rounded-lg border border-white/15 px-3 text-sm">Vazgeç</button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {duz && (
        <div className="flex flex-wrap items-center gap-2">
          <input className={`${girdi} max-w-xs`} placeholder="Yeni panel adı" value={yeniPanel} onChange={(e) => setYeniPanel(e.target.value)} />
          <button
            type="button"
            disabled={bekle || !yeniPanel.trim()}
            onClick={() => { const ad = yeniPanel; setYeniPanel(""); calistir("Panel eklendi.", () => genelPanelEkle(turKodu, ad)); }}
            className="min-h-9 rounded-lg border border-white/15 px-3 text-sm hover:bg-white/10 disabled:opacity-40"
          >
            + Yeni panel
          </button>
          <span className="text-xs text-white/40">Panel bu dosya türünün tüm dosyalarında görünür.</span>
        </div>
      )}

      {mesaj && (
        <div role="status" className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-white/15 bg-[#2b3140] px-4 py-2 text-sm text-white shadow-lg">
          {mesaj.yazi}
          {mesaj.geri && (
            <button type="button" onClick={async () => { const g = mesaj.geri!; setMesaj(null); await g(); }} className="rounded-lg border border-white/20 px-2 py-0.5 text-xs hover:bg-white/10">↶ Geri al</button>
          )}
          <button type="button" aria-label="Kapat" onClick={() => setMesaj(null)} className="text-white/50 hover:text-white">✕</button>
        </div>
      )}
    </section>
  );
}

function AlanSatiri({
  alan,
  oncekiId,
  sonrakiId,
  dosyaId,
  duz,
  bekle,
  calistir,
  setMesaj,
}: {
  alan: OzelAlan;
  oncekiId?: string;
  sonrakiId?: string;
  dosyaId: string;
  duz: boolean;
  bekle: boolean;
  calistir: (yazi: string, is: () => Promise<{ ok: boolean; hata?: string }>, geri?: () => Promise<unknown>) => void;
  setMesaj: (m: { yazi: string; geri?: () => Promise<unknown> } | null) => void;
}) {
  const [deger, setDeger] = useState(alan.deger);
  const eksik = !deger && alan.zorunluluk !== "ISTEGE_BAGLI";

  const kaydet = async (yeni: string) => {
    if (yeni === alan.deger) return;
    const s = await genelAlanDegeriYaz(alan.id, dosyaId, yeni);
    if (!s.ok) return setMesaj({ yazi: s.hata });
    const onceki = s.onceki ?? "";
    setMesaj({ yazi: "Kaydedildi.", geri: async () => { setDeger(onceki); await genelAlanDegeriYaz(alan.id, dosyaId, onceki); } });
  };

  const tip = alan.veriTuru === "tarih" ? "date" : "text";
  // Tür sonradan değiştiyse eski değer silinmez; yeni türde gösterilemiyorsa altında yazılır.
  const uyumsuz = alan.veriTuru === "tarih" && deger !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(deger);
  const sabit = alan.veriTuru === "evethayir" ? ["Evet", "Hayır"] : alan.secenekler;
  const kaydir = (hedef: string) => calistir("Kutunun yeri değişti.", () => genelAlanYerDegistir(alan.id, hedef), () => genelAlanYerDegistir(alan.id, hedef));
  return (
    <div className={`flex flex-col gap-1 ${alan.gizli ? "opacity-50" : ""}`}>
      <label className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-wide text-white/50">
        {alan.ad}
        {alan.zorunluluk === "ENGELLER" && <span className="rounded border border-red-400/60 px-1 text-[10px] normal-case text-red-300">zorunlu</span>}
        {alan.zorunluluk === "GOREV" && <span className="rounded border border-amber-300/60 px-1 text-[10px] normal-case text-amber-200">zorunlu → görev</span>}
        {duz && (
          <span className="flex flex-wrap gap-1 normal-case">
            <button type="button" aria-label="Kutuyu yukarı al" disabled={bekle || !oncekiId} onClick={() => kaydir(oncekiId!)} className="min-h-7 rounded-md border border-white/15 px-1.5 text-[11px] disabled:opacity-30">▲</button>
            <button type="button" aria-label="Kutuyu aşağı al" disabled={bekle || !sonrakiId} onClick={() => kaydir(sonrakiId!)} className="min-h-7 rounded-md border border-white/15 px-1.5 text-[11px] disabled:opacity-30">▼</button>
            <select
              aria-label="Veri türü"
              value={alan.veriTuru}
              disabled={bekle}
              onChange={(e) => calistir("Veri türü değişti (kayıtlı değerler korunur).", () => genelAlanGuncelle(alan.id, { veriTuru: e.target.value }), () => genelAlanGuncelle(alan.id, { veriTuru: alan.veriTuru }))}
              className="min-h-7 rounded-md border border-white/15 bg-black/30 px-1 text-[11px]"
            >
              {Object.entries(TUR_ETIKETI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            {alan.veriTuru === "liste" && (
              <button
                type="button"
                disabled={bekle}
                onClick={() => {
                  const yeni = window.prompt("Seçenekler (virgülle ayırın):", alan.secenekler.join(", "));
                  if (yeni !== null) calistir("Seçenekler değişti.", () => genelAlanGuncelle(alan.id, { secenekler: secenekAyir(yeni) }), () => genelAlanGuncelle(alan.id, { secenekler: alan.secenekler }));
                }}
                className="min-h-7 rounded-md border border-white/15 px-1.5 text-[11px]"
              >
                Seçenekler
              </button>
            )}
            <button
              type="button"
              disabled={bekle}
              onClick={() => {
                const yeni = window.prompt("Alanın yeni başlığı (yalnız başlık değişir):", alan.ad);
                if (yeni && yeni.trim() !== alan.ad) calistir("Alan başlığı değişti.", () => genelAlanGuncelle(alan.id, { ad: yeni }), () => genelAlanGuncelle(alan.id, { ad: alan.ad }));
              }}
              className="min-h-7 rounded-md border border-white/15 px-1.5 text-[11px]"
            >
              Ad
            </button>
            <select
              aria-label="Zorunluluk"
              value={alan.zorunluluk}
              disabled={bekle}
              onChange={(e) => calistir("Zorunluluk değişti.", () => genelAlanGuncelle(alan.id, { zorunluluk: e.target.value }), () => genelAlanGuncelle(alan.id, { zorunluluk: alan.zorunluluk }))}
              className="min-h-7 rounded-md border border-white/15 bg-black/30 px-1 text-[11px]"
            >
              {Object.entries(ZORUNLULUK_ETIKETI).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
            <button type="button" disabled={bekle} onClick={() => calistir(alan.gizli ? "Alan gösterildi." : "Alan gizlendi (veri silinmedi).", () => genelAlanGuncelle(alan.id, { gizli: !alan.gizli }), () => genelAlanGuncelle(alan.id, { gizli: alan.gizli }))} className="min-h-7 rounded-md border border-white/15 px-1.5 text-[11px]">
              {alan.gizli ? "Göster" : "Gizle"}
            </button>
          </span>
        )}
      </label>
      {alan.veriTuru === "uzun" ? (
        <textarea rows={3} value={deger} onChange={(e) => setDeger(e.target.value)} onBlur={() => kaydet(deger)} placeholder="Girilmedi" className={`${girdi} ${eksik ? "border-red-400/70" : ""}`} />
      ) : alan.veriTuru === "evethayir" || alan.veriTuru === "liste" ? (
        <select value={deger} onChange={(e) => { setDeger(e.target.value); kaydet(e.target.value); }} className={`${girdi} ${eksik ? "border-red-400/70" : ""}`}>
          <option value="">Seçilmedi</option>
          {sabit.map((x) => <option key={x} value={x}>{x}</option>)}
          {deger && !sabit.includes(deger) && <option value={deger}>{deger} (listede yok)</option>}
        </select>
      ) : (
        <input type={tip} inputMode={alan.veriTuru === "sayi" || alan.veriTuru === "tutar" ? "decimal" : undefined} value={deger} onChange={(e) => setDeger(e.target.value)} onBlur={() => kaydet(deger)} placeholder="Girilmedi" className={`${girdi} ${eksik ? "border-red-400/70" : ""}`} />
      )}
      {uyumsuz && <p className="text-xs text-amber-200">Kayıtlı değer: {deger} (tarih biçiminde değil; korunuyor)</p>}
    </div>
  );
}

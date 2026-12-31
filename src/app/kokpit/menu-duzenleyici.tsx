"use client";

import { useState, useTransition } from "react";
import {
  MENU_OGE_ADLARI,
  klasorMu,
  menuDuzeniniUygula,
  ogeKaydir,
  ogeTasi,
  klasorEkle,
  klasorAdiDegistir,
  klasorSil,
  type MenuDuzeni,
  type MenuKlasoru,
} from "@/core/menu/kisisel-duzen";
import {
  kisiselMenuDuzeniKaydet,
  kisiselMenuDuzeniniSifirla,
  varsayilanMenuDuzeniKaydet,
  varsayilanMenuDuzeniniKaldir,
} from "@/core/menu/kisisel-duzen-actions";

// "Menü Düzenleyici": sol menüdeki ana öğeleri sürükle-bırak (telefonda ▲▼) ile sıralar,
// kişisel klasörler açar. Yönetici aynı düzeni "herkes için varsayılan" yapabilir.
export function MenuDuzenleyici({
  baslangic,
  gorunur,
  yonetici,
  kisiselDuzenVar,
  varsayilanAtanmis,
  kapat,
}: {
  baslangic: MenuDuzeni;
  gorunur: Set<string>;
  yonetici: boolean;
  kisiselDuzenVar: boolean;
  varsayilanAtanmis: boolean;
  kapat: () => void;
}) {
  const [taslak, setTaslakHam] = useState<MenuDuzeni>(() => menuDuzeniniUygula(baslangic, gorunur));
  const [gecmis, setGecmis] = useState<MenuDuzeni[]>([]);
  const [surukle, setSurukle] = useState<string | null>(null);
  const [mesaj, setMesaj] = useState<string | null>(null);
  const [bekliyor, basla] = useTransition();

  function degistir(yeni: MenuDuzeni) {
    if (yeni === taslak) return;
    setGecmis((g) => [...g.slice(-30), taslak]);
    setTaslakHam(yeni);
    setMesaj(null);
  }
  function geriAl() {
    setGecmis((g) => {
      const son = g[g.length - 1];
      if (son) setTaslakHam(son);
      return g.slice(0, -1);
    });
  }
  function calistir(is: () => Promise<void>, tamam: string, kapatilsin = true) {
    basla(async () => {
      try {
        await is();
        setMesaj(tamam);
        if (kapatilsin) kapat();
      } catch (e) {
        setMesaj(e instanceof Error ? e.message : "İşlem yapılamadı.");
      }
    });
  }

  const klasorler = taslak.ogeler.filter(klasorMu);
  function birak(e: React.DragEvent, hedef: string, hedefKlasorMu: boolean, hedefKlasoru: string | null) {
    e.preventDefault();
    if (!surukle || surukle === hedef) return setSurukle(null);
    const r = e.currentTarget.getBoundingClientRect();
    const ustYari = e.clientY < r.top + r.height / 2;
    if (hedefKlasorMu && !ustYari) degistir(ogeTasi(taslak, surukle, hedef));
    else degistir(ogeTasi(taslak, surukle, hedefKlasoru, hedef));
    setSurukle(null);
  }

  function satir({ id, klasorId, ad, klasor }: { id: string; klasorId: string | null; ad: string; klasor?: MenuKlasoru }) {
    return (
      <div
        key={id}
        draggable
        onDragStart={() => setSurukle(id)}
        onDragEnd={() => setSurukle(null)}
        onDragOver={(e) => surukle && e.preventDefault()}
        onDrop={(e) => birak(e, id, !!klasor, klasorId)}
        className={`flex items-center gap-2 rounded-md bg-white/[0.05] px-2 py-1.5 text-sm text-white/90 ${klasorId ? "ml-6" : ""} ${surukle === id ? "opacity-40" : ""}`}
      >
        <span aria-hidden="true" title="Sürükleyin" className="cursor-grab select-none text-white/40">⠿</span>
        {klasor ? (
          <input
            value={klasor.ad}
            maxLength={40}
            aria-label="Klasör adı"
            onChange={(e) => degistir(klasorAdiDegistir(taslak, klasor.id, e.target.value))}
            className="min-w-0 flex-1 rounded bg-white/10 px-1.5 py-0.5 text-sm font-semibold text-white outline-none focus:ring-1 focus:ring-[var(--accent)]"
          />
        ) : (
          <span className="min-w-0 flex-1 truncate">{ad}</span>
        )}
        {!klasor && klasorler.length > 0 && (
          <select
            aria-label={`${ad} için klasör seç`}
            value={klasorId ?? ""}
            onChange={(e) => degistir(ogeTasi(taslak, id, e.target.value || null))}
            className="max-w-[7rem] rounded bg-white/10 px-1 py-0.5 text-xs text-white/80"
          >
            <option value="">Klasör yok</option>
            {klasorler.map((k) => (
              <option key={k.id} value={k.id}>{k.ad}</option>
            ))}
          </select>
        )}
        <button type="button" aria-label="Yukarı" onClick={() => degistir(ogeKaydir(taslak, id, -1))} className="px-1 text-white/60 hover:text-white">▲</button>
        <button type="button" aria-label="Aşağı" onClick={() => degistir(ogeKaydir(taslak, id, 1))} className="px-1 text-white/60 hover:text-white">▼</button>
        {klasor && (
          <button
            type="button"
            aria-label="Klasörü kaldır (içindekiler silinmez)"
            title="Klasörü kaldır; içindekiler silinmez"
            onClick={() => degistir(klasorSil(taslak, klasor.id))}
            className="px-1 text-white/50 hover:text-[#ff7b72]"
          >✕</button>
        )}
      </div>
    );
  }

  const dugme = "rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white/90 hover:bg-white/15 disabled:opacity-40";
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3" aria-label="Menü Düzenleyici">
      <p className="px-1 text-xs text-white/55">
        Satırları sürükleyin (telefonda ▲▼ kullanın). Klasör açıp menüleri içine alabilirsiniz. Hiçbir menü silinmez; yalnız yeri değişir.
      </p>
      <div className="flex flex-col gap-1.5">
        {taslak.ogeler.map((k) =>
          klasorMu(k) ? (
            <div key={k.id} className="flex flex-col gap-1.5 rounded-lg border border-white/10 p-1.5">
              {satir({ id: k.id, klasorId: null, ad: k.ad, klasor: k })}
              {k.ogeler.length === 0 && <p className="ml-6 text-xs text-white/40">Boş klasör: menüleri buraya sürükleyin.</p>}
              {k.ogeler.map((o) => (
                satir({ id: o, klasorId: k.id, ad: MENU_OGE_ADLARI[o] })
              ))}
            </div>
          ) : (
            satir({ id: k, klasorId: null, ad: MENU_OGE_ADLARI[k] })
          ),
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={dugme} onClick={() => degistir(klasorEkle(taslak, "Yeni klasör"))}>＋ Klasör ekle</button>
        <button type="button" className={dugme} disabled={gecmis.length === 0} onClick={geriAl}>↶ Geri al</button>
      </div>
      <div className="flex flex-col gap-1.5 border-t border-white/10 pt-3">
        <button type="button" disabled={bekliyor} onClick={() => calistir(() => kisiselMenuDuzeniKaydet(taslak), "Kaydedildi.")} className="rounded-md bg-[var(--accent)] px-3 py-2 text-sm font-semibold text-white disabled:opacity-40">
          Kendi menüm olarak kaydet
        </button>
        {yonetici && (
          <button type="button" disabled={bekliyor} onClick={() => calistir(() => varsayilanMenuDuzeniKaydet(taslak), "Herkes için varsayılan düzen atandı.")} className={dugme}>
            Herkes için varsayılan yap
          </button>
        )}
        {kisiselDuzenVar && (
          <button type="button" disabled={bekliyor} onClick={() => calistir(kisiselMenuDuzeniniSifirla, "Varsayılan düzene dönüldü.")} className={dugme}>
            Benim düzenimi kaldır, varsayılana dön
          </button>
        )}
        {yonetici && varsayilanAtanmis && (
          <button type="button" disabled={bekliyor} onClick={() => calistir(varsayilanMenuDuzeniniKaldir, "Atanan varsayılan kaldırıldı.")} className={dugme}>
            Atanmış varsayılanı kaldır (yerleşik düzen)
          </button>
        )}
        <button type="button" onClick={kapat} className={dugme}>Kaydetmeden çık</button>
        {mesaj && <p role="status" className="text-xs text-white/70">{mesaj}</p>}
      </div>
    </div>
  );
}

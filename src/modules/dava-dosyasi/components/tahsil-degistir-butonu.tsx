"use client";

import { useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { Dugme } from "@/core/ui/button";
import { Alan, Etiket, Girdi } from "@/core/ui/form";
import { ParaGirdisi } from "@/core/ui/para-girdisi";
import { OdemeAlanlari } from "@/modules/dava-dosyasi/components/odeme-alanlari";
import { karsiTarafAlacagiGuncelle } from "@/modules/dava-dosyasi/lib/actions";
import type { AlacakDuzenleme } from "@/modules/dava-dosyasi/lib/odeme-asamasi";

// Karsi taraf alacaginda odemeyi isleme (IKO / IKSO) ve yanlis girisi duzeltme.
export function TahsilDegistirButonu({ alacak, dosyaId }: { alacak: AlacakDuzenleme; dosyaId: string }) {
  const [acik, setAcik] = useState(false);
  const [hata, setHata] = useState("");
  const [beklemede, baslat] = useTransition();

  return (
    <div className="text-left">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {alacak.dekontAd && (
          <a href={`/api/karsi-alacak/dekont?id=${alacak.id}`} target="_blank" className="text-xs text-[#6db8ff] hover:underline">
            Dekont
          </a>
        )}
        <Dugme type="button" varyant="ikincil" boyut="kompakt" onClick={() => setAcik(true)}>
          Ödeme / düzelt
        </Dugme>
      </div>
      {acik &&
        createPortal(
          <div className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto bg-black/70 p-4">
        <form
          className="glass my-auto grid w-full max-w-sm gap-3 rounded-2xl bg-[#1c1c1e] p-4 text-left"
          action={(formData) =>
            baslat(async () => {
              const s = await karsiTarafAlacagiGuncelle(alacak.id, dosyaId, formData);
              setHata(s.hata ?? "");
              if (!s.hata) setAcik(false);
            })
          }
        >
          <Alan>
            <Etiket htmlFor={`t-${alacak.id}`}>Tutar</Etiket>
            <ParaGirdisi id={`t-${alacak.id}`} name="tutar" defaultValue={alacak.tutar} required />
          </Alan>
          <Alan>
            <Etiket htmlFor={`a-${alacak.id}`}>Açıklama</Etiket>
            <Girdi id={`a-${alacak.id}`} name="aciklama" defaultValue={alacak.aciklama} required />
          </Alan>
          <OdemeAlanlari
            onEk={alacak.id}
            durum={alacak.asama ?? (alacak.tahsilEdildiMi ? "ODENDI" : "")}
            tarih={alacak.tahsilTarihi ?? ""}
            dekontAd={alacak.dekontAd}
          />
          {hata && <p className="text-xs text-[#ff7a70]">{hata}</p>}
          {alacak.sonIz && <p className="text-xs text-white/40">Son değişiklik: {alacak.sonIz}</p>}
          <div className="flex justify-end gap-2">
            <Dugme type="button" varyant="ikincil" onClick={() => setAcik(false)}>
              Vazgeç
            </Dugme>
            <Dugme type="submit" disabled={beklemede}>
              Kaydet
            </Dugme>
          </div>
        </form>
          </div>,
          document.body,
        )}
    </div>
  );
}

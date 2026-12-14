"use client";

import { useState, useTransition } from "react";
import type { Kullanici, Oneri } from "@prisma/client";
import { oneriBaglantisiniKaldir, oneriGelistirmeyeCevir, oneriIslendiIsaretle, oneriSil } from "@/core/oneri/actions";
import { Dugme } from "@/core/ui/button";

type OneriSatiriProps = {
  oneri: Oneri & { kullanici: Kullanici };
};

export function OneriSatiri({ oneri }: OneriSatiriProps) {
  const [isaretlemePending, isaretle] = useTransition();
  const [silmePending, sil] = useTransition();
  const [cevirPending, cevir] = useTransition();
  const [hata, setHata] = useState("");

  return (
    <div className={`glass rounded-2xl p-5 ${oneri.islendiMi || oneri.geriCekildi ? "opacity-60" : ""}`}>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm text-white/60">
          <span className="font-medium text-white">{oneri.kullanici.adSoyad}</span>
          <span className="mx-2 text-white/25">·</span>
          {oneri.sayfaYolu}
          {oneri.tur && <span className="ml-2 rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-white/80">{oneri.tur}</span>}
          <span className="mx-2 text-white/25">·</span>
          {new Date(oneri.olusturmaTarihi).toLocaleString("tr-TR")}
        </div>
        <div className="flex flex-wrap gap-2">
          {oneri.geriCekildi && <span className="rounded-full bg-white/10 px-2 py-1 text-xs text-white/60">Gönderen geri çekti</span>}
          {oneri.gelistirmeId ? (
            <Dugme
              type="button"
              varyant="ikincil"
              disabled={cevirPending}
              onClick={() => {
                if (window.confirm("Geliştirmeler panelindeki bağlantı kaldırılsın mı? (Panodaki kart silinmez)")) {
                  cevir(async () => {
                    const s = await oneriBaglantisiniKaldir(oneri.id);
                    setHata(s.hata ?? "");
                  });
                }
              }}
            >
              Geliştirmelerde · bağlantıyı kaldır
            </Dugme>
          ) : (
            !oneri.geriCekildi && (
              <Dugme
                type="button"
                disabled={cevirPending}
                onClick={() =>
                  cevir(async () => {
                    const s = await oneriGelistirmeyeCevir(oneri.id);
                    setHata(s.hata ?? "");
                  })
                }
              >
                Geliştirmeye çevir
              </Dugme>
            )
          )}
          {!oneri.islendiMi && (
            <Dugme
              type="button"
              varyant="ikincil"
              disabled={isaretlemePending}
              onClick={() => isaretle(() => oneriIslendiIsaretle(oneri.id))}
            >
              İşlendi olarak işaretle
            </Dugme>
          )}
          <Dugme
            type="button"
            varyant="tehlike"
            disabled={silmePending}
            onClick={() => {
              if (window.confirm("Bu öneri silinsin mi?")) {
                sil(() => oneriSil(oneri.id));
              }
            }}
          >
            Sil
          </Dugme>
        </div>
      </div>
      {hata && <p className="mb-2 text-xs text-[#ff7a70]">{hata}</p>}
      {oneri.oturumDurumu && (
        <p className={`mb-1 text-xs ${oneri.oturumDurumu === "BASLATILDI" ? "text-[#5fd97a]" : "text-[#f2b04c]"}`}>
          Claude oturumu: {oneri.oturumNotu ?? oneri.oturumDurumu}
        </p>
      )}
      {oneri.oge && <p className="mb-1 text-xs text-white/45">Seçilen öğe: {oneri.oge}</p>}
      <p className="mb-3 text-sm text-white/85 whitespace-pre-wrap">{oneri.metin}</p>
      {oneri.gorselVeri && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={oneri.gorselVeri}
          alt="Önerilen bölge"
          className="max-h-64 rounded-lg border border-white/10 object-contain"
        />
      )}
    </div>
  );
}

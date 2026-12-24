"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Dugme } from "@/core/ui/button";
import { otopilotGeriAl } from "@/modules/otopilot/lib/actions";

type Parti = { id: string; ozet: string; dosyaAdi: string | null; kullaniciAdi: string; durum: string; not: string | null; tarih: string };

export function PartiListesi({ partiler }: { partiler: Parti[] }) {
  const router = useRouter();
  const [bekliyor, basla] = useTransition();
  const [onayBekleyen, setOnayBekleyen] = useState<string | null>(null);
  const [mesaj, setMesaj] = useState<string | null>(null);

  if (partiler.length === 0) return null;
  return (
    <section className="mt-8">
      <h2 className="mb-2 text-lg font-semibold text-white">Önceki yüklemeler</h2>
      <p className="mb-3 text-xs text-white/50">Yanlış giriş olduysa bir yüklemenin tamamını geri alabilirsiniz. Sonradan başka kayıt eklenen dava ya da müvekkil silinmez.</p>
      {mesaj && <p className="mb-2 rounded-lg bg-white/[0.06] px-3 py-2 text-sm text-white/80">{mesaj}</p>}
      <ul className="divide-y divide-white/10 rounded-2xl glass">
        {partiler.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
            <div>
              <div className="text-white/90">{p.ozet}</div>
              <div className="text-xs text-white/50">
                {new Date(p.tarih).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })} · {p.kullaniciAdi}
                {p.dosyaAdi ? ` · ${p.dosyaAdi}` : ""}
                {p.durum === "GERI_ALINDI" ? " · geri alındı" : ""}
              </div>
              {p.not && <div className="text-xs text-[#f2b84b]">{p.not}</div>}
            </div>
            {p.durum === "UYGULANDI" &&
              (onayBekleyen === p.id ? (
                <span className="flex items-center gap-2">
                  <span className="text-xs text-white/60">Tüm parti geri alınsın mı?</span>
                  <Dugme
                    varyant="tehlike"
                    boyut="kompakt"
                    disabled={bekliyor}
                    onClick={() =>
                      basla(async () => {
                        const s = await otopilotGeriAl(p.id);
                        setMesaj(s.hata ?? s.mesaj ?? null);
                        setOnayBekleyen(null);
                        router.refresh();
                      })
                    }
                  >
                    Evet, geri al
                  </Dugme>
                  <Dugme varyant="ikincil" boyut="kompakt" onClick={() => setOnayBekleyen(null)}>Vazgeç</Dugme>
                </span>
              ) : (
                <Dugme varyant="ikincil" boyut="kompakt" onClick={() => setOnayBekleyen(p.id)}>Partiyi geri al</Dugme>
              ))}
          </li>
        ))}
      </ul>
    </section>
  );
}

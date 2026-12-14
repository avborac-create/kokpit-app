"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { mesajDuzelt, mesajGeriCek, mesajGonder, mesajiGoreveCevir, okunduIsaretle } from "./actions";

export type Kisi = { id: string; ad: string; okunmamis: number; sonZaman: number; sonOzet: string };
export type Mesaj = { id: string; benim: boolean; metin: string; geriCekildi: boolean; duzenlendi: boolean; zaman: string; okundu: boolean; gorevId: string | null; gorevTamam: boolean };

const alan = "alan-bmw [color-scheme:dark]";

export function MesajPaneli({ kisiler, secili, mesajlar }: { kisiler: Kisi[]; secili: Kisi | null; mesajlar: Mesaj[] }) {
  const yonlendirici = useRouter();
  const [bekliyor, basla] = useTransition();
  const [metin, setMetin] = useState("");
  const [hata, setHata] = useState("");
  const [duzenlenen, setDuzenlenen] = useState<{ id: string; metin: string } | null>(null);
  const alt = useRef<HTMLDivElement>(null);

  const okunmamis = secili?.okunmamis ?? 0;
  useEffect(() => {
    if (secili && okunmamis > 0) {
      void okunduIsaretle(secili.id).then(() => yonlendirici.refresh());
    }
  }, [secili, okunmamis, yonlendirici]);
  useEffect(() => {
    alt.current?.scrollIntoView({ block: "end" });
  }, [mesajlar.length, secili?.id]);

  function gonder() {
    if (!secili || !metin.trim()) return;
    basla(async () => {
      const s = await mesajGonder(secili.id, metin);
      setHata(s.hata ?? "");
      if (!s.hata) setMetin("");
      yonlendirici.refresh();
    });
  }

  function islem(is: () => Promise<{ hata?: string }>) {
    basla(async () => {
      const s = await is();
      setHata(s.hata ?? "");
      if (!s.hata) setDuzenlenen(null);
      yonlendirici.refresh();
    });
  }

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-3 p-4 md:flex-row">
      {/* Sol: kisiler (menu solda, yazma sagda ilkesi) */}
      <aside className="shrink-0 rounded-2xl border border-white/10 bg-white/[0.04] p-2 md:w-64">
        <h1 className="px-2 py-1.5 text-base font-semibold text-white">Mesajlar</h1>
        <ul className="flex max-h-[60vh] flex-col gap-0.5 overflow-y-auto">
          {kisiler.map((x) => (
            <li key={x.id}>
              <Link
                href={`/kokpit/mesajlar?kisi=${x.id}`}
                className={`flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm ${secili?.id === x.id ? "bg-[var(--accent)]/25 text-white" : "text-white/75 hover:bg-white/10"}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{x.ad}</span>
                  {x.sonOzet && <span className="block truncate text-xs text-white/40">{x.sonOzet}</span>}
                </span>
                {x.okunmamis > 0 && <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-xs font-semibold text-white">{x.okunmamis}</span>}
              </Link>
            </li>
          ))}
          {kisiler.length === 0 && <li className="px-2 py-2 text-sm text-white/40">Başka kullanıcı yok.</li>}
        </ul>
      </aside>

      {/* Sag: yazisma ve giris */}
      <section className="flex min-h-[50vh] min-w-0 flex-1 flex-col rounded-2xl border border-white/10 bg-white/[0.04] p-4">
        {!secili ? (
          <p className="m-auto text-sm text-white/45">Yazışmak için soldan bir kişi seçin.</p>
        ) : (
          <>
            <h2 className="mb-3 text-base font-semibold text-white">{secili.ad}</h2>
            <ul className="flex max-h-[55vh] flex-1 flex-col gap-2 overflow-y-auto">
              {mesajlar.length === 0 && <li className="text-sm text-white/40">Henüz mesaj yok.</li>}
              {mesajlar.map((m) => (
                <li key={m.id} className={`max-w-[88%] rounded-2xl px-3.5 py-2 ${m.benim ? "self-end bg-[var(--accent)]/25" : "self-start bg-white/[0.07]"}`}>
                  {m.geriCekildi ? (
                    <div className="text-sm italic text-white/40">{m.benim ? "Bu mesajı geri çektiniz." : "Bu mesaj geri çekildi."}</div>
                  ) : duzenlenen?.id === m.id ? (
                    <div className="flex flex-col gap-1.5">
                      <textarea value={duzenlenen.metin} onChange={(e) => setDuzenlenen({ id: m.id, metin: e.target.value })} rows={3} className={`${alan} w-full resize-y`} />
                      <div className="flex gap-2 text-xs">
                        <button type="button" disabled={bekliyor} onClick={() => islem(() => mesajDuzelt(m.id, duzenlenen.metin))} className="rounded-lg bg-[var(--accent)] px-3 py-1 font-semibold text-white disabled:opacity-50">Kaydet</button>
                        <button type="button" onClick={() => setDuzenlenen(null)} className="rounded-lg border border-white/15 px-3 py-1 text-white/70">Vazgeç</button>
                      </div>
                    </div>
                  ) : (
                    <div className="whitespace-pre-wrap break-words text-[15px] text-white">{m.metin}</div>
                  )}
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-white/40">
                    <span>{m.zaman}</span>
                    {m.duzenlendi && !m.geriCekildi && <span>düzeltildi</span>}
                    {m.benim && !m.geriCekildi && <span>{m.okundu ? "okundu" : "gönderildi"}</span>}
                    {m.gorevId && (
                      <Link href={`/kokpit/isler?is=${m.gorevId}`} className="text-[var(--accent)] underline">
                        {m.gorevTamam ? "✓ görev tamamlandı" : "görev olarak açıldı"}
                      </Link>
                    )}
                    {m.benim && m.geriCekildi && (
                      <button type="button" onClick={() => islem(() => mesajGeriCek(m.id, true))} className="hover:text-white/80">Geri al</button>
                    )}
                    {!m.geriCekildi && duzenlenen?.id !== m.id && (
                      <>
                        {!m.gorevId && (
                          <button type="button" disabled={bekliyor} onClick={() => islem(async () => mesajiGoreveCevir(m.id))} className="hover:text-white/80">Göreve çevir</button>
                        )}
                        {m.benim && (
                          <>
                            <button type="button" onClick={() => setDuzenlenen({ id: m.id, metin: m.metin })} className="hover:text-white/80">Düzelt</button>
                            <button type="button" onClick={() => islem(() => mesajGeriCek(m.id))} className="hover:text-white/80">Geri çek</button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </li>
              ))}
              <div ref={alt} />
            </ul>
            {hata && <p className="mt-2 text-xs text-red-300">{hata}</p>}
            <div className="mt-3 flex gap-2">
              <textarea
                value={metin}
                onChange={(e) => setMetin(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) gonder();
                }}
                rows={2}
                placeholder={`${secili.ad} kişisine yaz… (Ctrl+Enter gönderir)`}
                className={`${alan} flex-1 resize-y`}
              />
              <button type="button" disabled={bekliyor || !metin.trim()} onClick={gonder} className="self-end rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                Gönder
              </button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { kumeLideriniBelirle, kumeyeDosyaEkle, yeniKumeKur, yeniKumeyiGeriAl } from "@/modules/dava-dosyasi/lib/kume-actions";
import type { KumeAdayi } from "@/modules/dava-dosyasi/lib/queries";

export type KumeKurmaVerisi = { dosyalar: KumeAdayi[]; kumeler: { id: string; ad: string }[]; onerilenAd: string };

// Dosya müvekkil torbasındaysa (olay kümesi yoksa) gösterilen kart: "Küme kur" ya da var olan kümeye ekle.
export function KumesizKart({ buDosyaId, buDosyaEtiketi, veri }: { buDosyaId: string; buDosyaEtiketi: string; veri: KumeKurmaVerisi }) {
  const router = useRouter();
  const [acik, setAcik] = useState(false);
  const [ad, setAd] = useState(veri.onerilenAd);
  const [secili, setSecili] = useState<Set<string>>(new Set());
  const [lider, setLider] = useState<string>(buDosyaId);
  const [hata, setHata] = useState<string | null>(null);
  const [bekliyor, basla] = useTransition();
  const [geri, setGeri] = useState<{ kumeId: string; eskiler: Record<string, string | null> } | null>(null);

  function kur() {
    setHata(null);
    basla(async () => {
      const s = await yeniKumeKur({ dosyaIdleri: [buDosyaId, ...secili], ad, liderId: lider || null });
      if (!s.ok) return setHata(s.hata);
      setAcik(false);
      setGeri({ kumeId: s.kumeId, eskiler: s.eskiler });
      router.refresh();
    });
  }
  function geriAl() {
    if (!geri) return;
    basla(async () => {
      await yeniKumeyiGeriAl(geri.kumeId, geri.eskiler);
      setGeri(null);
      router.refresh();
    });
  }
  function ekle(kumeId: string) {
    setHata(null);
    basla(async () => {
      const s = await kumeyeDosyaEkle(kumeId, buDosyaId);
      if (!s.ok) return setHata(s.hata);
      router.refresh();
    });
  }
  const tg = (id: string) => setSecili((o) => { const y = new Set(o); if (!y.delete(id)) y.add(id); return y; });
  const uyeler = [{ id: buDosyaId, etiket: `${buDosyaEtiketi} (bu dosya)` }, ...veri.dosyalar.filter((d) => secili.has(d.id))];

  return (
    <section aria-label="Dosya Kümesi" className="mb-3 rounded-xl border border-white/15 bg-white/[0.04] p-3 text-sm">
      <h2 className="mb-1 text-sm font-semibold text-white">Dosya Kümesi</h2>
      <p className="mb-2 text-xs text-white/60">Bu dosya henüz bir olay kümesinde değil. Aynı olaya bağlı dosyalar tek kümede toplanır; kümede bir lider (gündemdeki) dosya olur.</p>
      {!acik && (
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setAcik(true)} className="rounded-full bg-amber-400 px-3 py-1 text-xs font-semibold text-black">Küme kur</button>
          {veri.kumeler.length > 0 && (
            <select
              aria-label="Var olan kümeye ekle"
              value=""
              disabled={bekliyor}
              onChange={(e) => e.target.value && ekle(e.target.value)}
              className="rounded-md border border-white/15 bg-transparent px-2 py-1 text-xs text-white/85"
            >
              <option value="">Var olan kümeye ekle…</option>
              {veri.kumeler.map((k) => <option key={k.id} value={k.id} className="text-black">{k.ad}</option>)}
            </select>
          )}
        </div>
      )}
      {acik && (
        <div className="space-y-2 rounded-lg border border-white/10 bg-black/20 p-2">
          <label className="block text-xs text-white/60">Küme adı
            <input value={ad} onChange={(e) => setAd(e.target.value)} className="mt-0.5 w-full rounded-md border border-white/15 bg-transparent px-2 py-1 text-sm text-white" />
          </label>
          <p className="text-xs text-white/60">Kümeye girecek diğer dosyalar (aynı müvekkil)</p>
          <ul className="max-h-40 overflow-y-auto text-xs">
            {veri.dosyalar.map((d) => (
              <li key={d.id}>
                <label className="flex items-start gap-2 py-1">
                  <input type="checkbox" checked={secili.has(d.id)} onChange={() => tg(d.id)} className="mt-0.5" />
                  <span>{d.etiket}{d.mevcutKume && <span className="ml-1 text-white/45">(şu an: {d.mevcutKume}, taşınır)</span>}</span>
                </label>
              </li>
            ))}
          </ul>
          <p className="text-xs text-white/60">Lider dosya</p>
          {uyeler.map((u) => (
            <label key={u.id} className="flex items-start gap-2 text-xs"><input type="radio" name="kumeLider" checked={lider === u.id} onChange={() => setLider(u.id)} className="mt-0.5" /> {u.etiket}</label>
          ))}
          <label className="flex items-start gap-2 text-xs"><input type="radio" name="kumeLider" checked={lider === ""} onChange={() => setLider("")} className="mt-0.5" /> Sonra seçeceğim</label>
          <div className="flex gap-2">
            <button type="button" disabled={bekliyor || secili.size === 0} onClick={kur} className="rounded-md bg-amber-400 px-3 py-1 text-xs font-semibold text-black disabled:opacity-40">Kümeyi kur</button>
            <button type="button" onClick={() => setAcik(false)} className="rounded-md border border-white/15 px-3 py-1 text-xs text-white/80">Vazgeç</button>
          </div>
          {secili.size === 0 && <p className="text-xs text-white/45">Küme için bu dosya ile birlikte en az bir dosya daha seçin.</p>}
        </div>
      )}
      {geri && <p className="mt-2 text-xs text-emerald-300">Küme kuruldu. <button type="button" onClick={geriAl} disabled={bekliyor} className="underline">↶ Geri al</button></p>}
      {hata && <p className="mt-2 text-xs text-red-300">{hata}</p>}
    </section>
  );
}

export type KumeUyesi = { id: string; no: string; ad: string };

// Dosya kartının sağ sütunundaki "Dosya Kümesi" kartı: lider kim, üyeler kim; üye adına tıklayınca o dosyanın kartına gidilir.
// Lider seçilmediyse uyarı + "Lider seç". Her değişiklikte "Geri al" çıkar; iz kümeye yazılır.
export function KumeKarti({
  grupId,
  grupAdi,
  liderId,
  ekonomiModu,
  uyeler,
  buDosyaId,
  gecmis,
  adaylar,
}: {
  grupId: string;
  grupAdi: string;
  liderId: string | null;
  ekonomiModu: "KUME" | "MUNFERIT";
  uyeler: KumeUyesi[];
  buDosyaId: string;
  gecmis: { metin: string }[];
  adaylar: KumeAdayi[];
}) {
  const [bekliyor, basla] = useTransition();
  const [secimAcik, setSecimAcik] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [geriAl, setGeriAl] = useState<{ eskiId: string | null } | null>(null);
  const [ekleAcik, setEkleAcik] = useState(false);
  const [arama, setArama] = useState("");
  const [eklenen, setEklenen] = useState<{ dosyaId: string; eskiGrupId: string | null } | null>(null);

  const sirali = liderId ? [...uyeler.filter((u) => u.id === liderId), ...uyeler.filter((u) => u.id !== liderId)] : uyeler;

  function yap(dosyaId: string | null, geriAlma = false) {
    setHata(null);
    basla(async () => {
      const s = await kumeLideriniBelirle(grupId, dosyaId, geriAlma ? "Geri alındı" : undefined);
      if (!s.ok) return setHata(s.hata);
      setSecimAcik(false);
      setGeriAl(geriAlma ? null : { eskiId: s.eskiLiderId });
    });
  }

  function ekle(dosyaId: string) {
    setHata(null);
    basla(async () => {
      const s = await kumeyeDosyaEkle(grupId, dosyaId);
      if (!s.ok) return setHata(s.hata);
      setEkleAcik(false);
      setArama("");
      setEklenen({ dosyaId, eskiGrupId: s.eskiGrupId });
    });
  }

  function eklemeyiGeriAl() {
    if (!eklenen?.eskiGrupId) return;
    const { dosyaId, eskiGrupId } = eklenen;
    basla(async () => {
      const s = await kumeyeDosyaEkle(eskiGrupId, dosyaId);
      if (!s.ok) return setHata(s.hata);
      setEklenen(null);
    });
  }

  const q = arama.trim().toLocaleLowerCase("tr-TR");
  const filtreli = q ? adaylar.filter((a) => `${a.etiket} ${a.mevcutKume ?? ""}`.toLocaleLowerCase("tr-TR").includes(q)) : adaylar;

  return (
    <section aria-label="Dosya Kümesi" className="mb-3 rounded-xl border border-amber-400/40 bg-amber-400/[0.07] p-3 text-sm">
      <div className="mb-1 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-white">Dosya Kümesi</h2>
        <Link href={`/kokpit/dava-dosyalari/gruplar/${grupId}`} className="text-xs text-[#6db8ff] hover:underline">
          Kümeyi aç →
        </Link>
      </div>
      <p className="mb-2 text-xs text-white/55">
        {grupAdi} · ekonomi: {ekonomiModu === "KUME" ? "küme bazında" : "münferit"}
      </p>

      {!liderId && (
        <div className="mb-2 rounded-lg border border-orange-400/50 bg-orange-400/10 p-2 text-xs text-orange-200">
          ⚠ Lider seçilmedi. Kümenin şu an gündemde tuttuğunuz dosyasını seçin.
          <button type="button" onClick={() => setSecimAcik(true)} className="ml-2 rounded-md bg-amber-400 px-2 py-0.5 font-semibold text-black">
            Lider seç
          </button>
        </div>
      )}

      <ul className="divide-y divide-white/10">
        {sirali.map((u) => {
          const lider = u.id === liderId;
          const bu = u.id === buDosyaId;
          return (
            <li key={u.id} className="flex items-center gap-2 py-1.5">
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${lider ? "bg-amber-400/20 text-amber-300" : "bg-sky-400/15 text-sky-300"}`}>
                {lider ? "★ Lider" : "Üye"}
              </span>
              <span className="min-w-0 flex-1">
                {bu ? (
                  <span className="font-semibold text-white">{u.no} · {u.ad} <span className="text-xs font-normal text-white/50">(bu dosya)</span></span>
                ) : (
                  <Link href={`/kokpit/dava-dosyalari/${u.id}`} className="text-white/90 hover:text-[#6db8ff] hover:underline">
                    {u.no} · {u.ad}
                  </Link>
                )}
              </span>
              {liderId && !lider && (
                <button type="button" disabled={bekliyor} onClick={() => yap(u.id)} className="shrink-0 rounded-md border border-white/15 px-2 py-0.5 text-xs text-white/80 hover:bg-white/10">
                  Lider yap
                </button>
              )}
              {secimAcik && !lider && !liderId && (
                <button type="button" disabled={bekliyor} onClick={() => yap(u.id)} className="shrink-0 rounded-md bg-amber-400 px-2 py-0.5 text-xs font-semibold text-black">
                  Seç
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <div className="mt-2 flex flex-wrap gap-1.5">
        <Link
          href={`/kokpit/dava-dosyalari/yeni?bagliDosyaId=${buDosyaId}&kumeId=${grupId}`}
          className="rounded-full bg-[#2563eb] px-3 py-1 text-xs font-medium text-white hover:bg-[#1d4ed8]"
        >
          + Kümeye yeni dosya aç
        </Link>
        <button type="button" onClick={() => setEkleAcik((v) => !v)} className="rounded-md border border-white/15 px-2 py-1 text-xs text-white/85 hover:bg-white/10">
          Mevcut dosyayı kümeye ekle
        </button>
      </div>
      {ekleAcik && (
        <div className="mt-2 rounded-lg border border-white/10 bg-black/20 p-2">
          <input
            value={arama}
            onChange={(e) => setArama(e.target.value)}
            placeholder="Dosya ara: Kokpit no, esas no, konu…"
            aria-label="Kümeye eklenecek dosyayı ara"
            className="mb-1 w-full rounded-md border border-white/15 bg-transparent px-2 py-1 text-xs text-white placeholder:text-white/40"
          />
          {adaylar.length === 0 ? (
            <p className="text-xs text-white/50">Bu müvekkilin kümeye eklenebilecek başka dosyası yok.</p>
          ) : (
            <ul className="max-h-48 divide-y divide-white/10 overflow-y-auto text-xs">
              {filtreli.map((a) => (
                <li key={a.id}>
                  <button type="button" disabled={bekliyor} onClick={() => ekle(a.id)} className="block w-full px-1 py-1.5 text-left hover:bg-white/10">
                    {a.etiket}
                    {a.mevcutKume && <span className="ml-1 text-white/45">(şu an: {a.mevcutKume} kümesinde, taşınır)</span>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {eklenen && (
        <p className="mt-2 text-xs text-emerald-300">
          Dosya kümeye eklendi.{" "}
          {eklenen.eskiGrupId && (
            <button type="button" disabled={bekliyor} onClick={eklemeyiGeriAl} className="underline">
              ↶ Geri al
            </button>
          )}
        </p>
      )}
      {geriAl && (
        <button type="button" disabled={bekliyor} onClick={() => yap(geriAl.eskiId, true)} className="mt-2 rounded-md border border-white/15 px-2 py-0.5 text-xs text-white/80 hover:bg-white/10">
          ↶ Geri al
        </button>
      )}
      {hata && <p className="mt-2 text-xs text-red-300">{hata}</p>}
      {gecmis.length > 0 && (
        <details className="mt-2 text-xs text-white/50">
          <summary className="cursor-pointer">Lider geçmişi</summary>
          {gecmis.map((g, i) => (
            <p key={i}>{g.metin}</p>
          ))}
        </details>
      )}
    </section>
  );
}

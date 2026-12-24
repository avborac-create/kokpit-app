"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { dosyaMasrafiYansitmaDegistir } from "@/modules/dava-dosyasi/lib/actions";
import { dekontGeldi, harcamadanOdemeTalebi, istendiIsaretle, istenmeGeriAl, karsiTahsilDegistir, karsiTahsilEdildi } from "@/modules/dava-dosyasi/lib/harcama-takip-actions";

export type HarcamaSatiri = {
  id: string;
  tarih: string;
  tarihTeyit: boolean;
  tur: string;
  aciklama: string;
  ek: string;
  tutar: number;
  odeyen: string;
  iptal: boolean;
  hedef: "MUVEKKIL" | "BURO" | "BORCLU";
  karsiTahsil: string | null;
  karsiTahsilTarihi: string | null;
  istenme: string | null;
  talep: { id: string; no: string; durum: string } | null;
  dekontBekleniyor: boolean;
  izler: string[];
};

const para = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const HEDEF = { MUVEKKIL: "Müvekkile", BURO: "Büroya", BORCLU: "Karşı tarafa" } as const;
type Suzgec = "tumu" | "MUVEKKIL" | "BURO" | "karsi";

const istenecekMi = (s: HarcamaSatiri) => s.hedef === "BORCLU" || s.karsiTahsil === "EVET";
const buton = "rounded-full border border-white/15 px-2.5 py-1 text-xs text-white/70 hover:bg-white/10 disabled:opacity-40";

export function HarcamaListesi({ dosyaId, satirlar }: { dosyaId: string; satirlar: HarcamaSatiri[] }) {
  const [suzgec, setSuzgec] = useState<Suzgec>("tumu");
  const gecerli = satirlar.filter((s) => !s.iptal);
  const toplam = (l: HarcamaSatiri[]) => l.reduce((t, s) => t + s.tutar, 0);
  const karsi = gecerli.filter(istenecekMi);
  const kutular: { k: Suzgec; ad: string; liste: HarcamaSatiri[]; alt: string; renk: string }[] = [
    { k: "BURO", ad: "Büroya yansıyan", liste: gecerli.filter((s) => s.hedef === "BURO"), alt: "büro üstlendi", renk: "border-[#e0a030]/60" },
    {
      k: "MUVEKKIL",
      ad: "Müvekkile yansıyan",
      liste: gecerli.filter((s) => s.hedef === "MUVEKKIL"),
      alt: `istenmemiş ${para.format(toplam(gecerli.filter((s) => s.hedef === "MUVEKKIL" && !s.istenme && (!s.talep || s.talep.durum === "IPTAL"))))}`,
      renk: "border-[#4da3ff]/60",
    },
    { k: "karsi", ad: "Karşı taraftan istenecek", liste: karsi, alt: `tahsil bekleyen ${para.format(toplam(karsi.filter((s) => !s.karsiTahsilTarihi)))}`, renk: "border-[#a67cff]/60" },
  ];
  const gorunen =
    suzgec === "tumu" ? satirlar : suzgec === "karsi" ? karsi : gecerli.filter((s) => s.hedef === suzgec);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {kutular.map((k) => (
          <button
            key={k.k}
            type="button"
            aria-pressed={suzgec === k.k}
            onClick={() => setSuzgec(suzgec === k.k ? "tumu" : k.k)}
            className={`glass rounded-2xl border px-3 py-2 text-left ${k.renk} ${suzgec === k.k ? "bg-white/10" : ""}`}
          >
            <span className="block text-xs text-white/60">{k.ad}</span>
            <b className="block text-lg tabular-nums text-white">{para.format(toplam(k.liste))}</b>
            <span className="block text-xs text-white/50">{k.alt}</span>
          </button>
        ))}
      </div>
      {gorunen.length === 0 ? (
        <p className="text-sm text-white/50">Bu bölümde harcama yok.</p>
      ) : (
        <ul className="glass m-0 list-none divide-y divide-white/10 rounded-2xl p-0">
          {gorunen.map((s) => (
            <Satir key={s.id} s={s} dosyaId={dosyaId} />
          ))}
        </ul>
      )}
    </div>
  );
}

function Satir({ s, dosyaId }: { s: HarcamaSatiri; dosyaId: string }) {
  const [bekliyor, basla] = useTransition();
  const [isteAcik, setIsteAcik] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const calistir = (f: () => Promise<unknown>) =>
    basla(async () => {
      setHata(null);
      try {
        await f();
      } catch (e) {
        if (e instanceof Error && e.message.includes("NEXT_REDIRECT")) throw e;
        setHata("İşlem yapılamadı, sayfayı yenileyip tekrar deneyin.");
      }
    });
  const talepGecerli = s.talep && s.talep.durum !== "IPTAL" ? s.talep : null;

  return (
    <li className={`flex flex-col gap-2 px-4 py-3 ${s.iptal ? "opacity-50" : ""}`}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-base">
        <span className="w-24 shrink-0 tabular-nums text-white/60">
          {s.tarih}
          {s.tarihTeyit && " ⏱"}
        </span>
        <span className="min-w-0 flex-1 max-sm:order-last max-sm:basis-full">
          <span className="block text-white">
            {[s.tur, s.aciklama].filter(Boolean).join(" · ")}
            {s.iptal && " (iptal)"}
          </span>
          <span className="block text-xs text-white/50">{[`Ödeyen: ${s.odeyen}`, s.ek].filter(Boolean).join(" · ")}</span>
        </span>
        <b className="tabular-nums text-white max-sm:ml-auto">{para.format(s.tutar)}</b>
        <Link href={`/kokpit/dava-dosyalari/${dosyaId}/masraflar/${s.id}/duzenle`} className="text-xs text-[var(--link)] hover:underline">
          Düzenle
        </Link>
      </div>
      {!s.iptal && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Kime yansıtılsın"
            value={s.hedef}
            disabled={bekliyor}
            onChange={(e) => calistir(() => dosyaMasrafiYansitmaDegistir(s.id, dosyaId, e.target.value as HarcamaSatiri["hedef"]))}
            className="rounded-full border border-[var(--accent)]/50 bg-black/30 px-2 py-1 text-white"
          >
            {(Object.keys(HEDEF) as HarcamaSatiri["hedef"][]).map((h) => (
              <option key={h} value={h}>{HEDEF[h]}</option>
            ))}
          </select>
          {s.hedef !== "BORCLU" && (
            <select
              aria-label="Karşı taraftan alınabilir mi"
              value={s.karsiTahsil ?? ""}
              disabled={bekliyor}
              onChange={(e) => calistir(() => karsiTahsilDegistir(s.id, dosyaId, e.target.value))}
              className="rounded-full border border-white/15 bg-black/30 px-2 py-1 text-white/80"
            >
              {s.karsiTahsil === null && <option value="">Karşı taraftan: sorulmadı</option>}
              <option value="HAYIR">Karşı taraftan istenmez</option>
              <option value="EVET">Karşı taraftan istenecek</option>
              <option value="BELIRSIZ">Karşı taraf: henüz bilmiyorum</option>
            </select>
          )}

          {s.hedef === "MUVEKKIL" &&
            (talepGecerli ? (
              <>
                <Link href={`/kokpit/odeme-talebi/${talepGecerli.id}`} className="rounded-full bg-[#ffd60a]/15 px-2.5 py-1 text-[#ffd60a]">
                  {talepGecerli.no} · {talepGecerli.durum === "GELDI" ? "ödendi" : talepGecerli.durum === "GONDERILDI" ? "istendi, bekliyor" : "taslak"}
                </Link>
              </>
            ) : s.istenme ? (
              <>
                <span className="rounded-full bg-[#ffd60a]/15 px-2.5 py-1 text-[#ffd60a]">Müvekkilden istendi: {s.istenme}</span>
                <button type="button" disabled={bekliyor} className={buton} onClick={() => calistir(() => istenmeGeriAl(s.id, dosyaId))}>Geri al</button>
              </>
            ) : (
              <>
                <span className="text-[#f0c94d]">Henüz istenmedi</span>
                <button type="button" disabled={bekliyor} className={buton} onClick={() => calistir(() => harcamadanOdemeTalebi(s.id, dosyaId))}>Ödeme Talebi Oluştur</button>
                <button type="button" disabled={bekliyor} className={buton} onClick={() => setIsteAcik(!isteAcik)}>Zaten istedim</button>
              </>
            ))}

          {istenecekMi(s) &&
            (s.karsiTahsilTarihi ? (
              <>
                <span className="rounded-full bg-[#32d74b]/15 px-2.5 py-1 text-[#32d74b]">✓ Karşı taraftan tahsil edildi · {s.karsiTahsilTarihi}</span>
                <button type="button" disabled={bekliyor} className={buton} onClick={() => calistir(() => karsiTahsilEdildi(s.id, dosyaId, false))}>Geri al</button>
              </>
            ) : (
              <button type="button" disabled={bekliyor} className={buton} onClick={() => calistir(() => karsiTahsilEdildi(s.id, dosyaId, true))}>Karşı taraftan tahsil edildi</button>
            ))}

          {s.dekontBekleniyor && (
            <button type="button" disabled={bekliyor} className={`${buton} !text-[#f0c94d]`} onClick={() => calistir(() => dekontGeldi(s.id, dosyaId, true))}>
              Dekont bekleniyor · Geldi
            </button>
          )}
        </div>
      )}
      {isteAcik && !s.istenme && !talepGecerli && (
        <form
          action={(f) => calistir(async () => { await istendiIsaretle(s.id, dosyaId, f); setIsteAcik(false); })}
          className="flex flex-wrap items-center gap-2 text-sm"
        >
          <input type="date" name="tarih" required defaultValue={new Date().toLocaleDateString("en-CA")} className="rounded-md border border-white/20 bg-black/20 px-2 py-1 text-white" />
          <input name="not" placeholder="Nasıl istendi (isteğe bağlı)" className="min-w-40 flex-1 rounded-md border border-white/20 bg-black/20 px-2 py-1 text-white" />
          <button type="submit" disabled={bekliyor} className={buton}>Kaydet</button>
          <button type="button" className={buton} onClick={() => setIsteAcik(false)}>Vazgeç</button>
        </form>
      )}
      {hata && <p className="text-xs text-[#ff7a70]">{hata}</p>}
      {s.izler.length > 0 && (
        <details className="text-xs text-white/45">
          <summary className="cursor-pointer">Geçmiş ({s.izler.length})</summary>
          <ul className="m-0 mt-1 list-none space-y-0.5 p-0">
            {s.izler.map((i, n) => (
              <li key={n}>{i}</li>
            ))}
          </ul>
        </details>
      )}
    </li>
  );
}

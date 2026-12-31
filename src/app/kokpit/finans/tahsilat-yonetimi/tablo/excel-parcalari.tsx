"use client";

import { memo, useState } from "react";
import { DAGILIM, SUTUN, type Sutun } from "@/modules/tahsilat/lib/tablo-sutunlari";
import { sayisal, sayiYaz, type Motor } from "./motor";
import s from "./excel.module.css";

const RENK: [string, string][] = [["🟩", s.yesil], ["🟦", s.mavi], ["🟨", s.sari], ["🟥", s.kirmizi], ["🟪", s.mor]];

export type SatirOzellikleri = {
  motor: Motor;
  r: number;
  kolonlar: number[];
  boy: number;
  noEni: number;
  // Seçili sütun aralığı (kolonlar içindeki sıra), yoksa -1
  bas: number;
  son: number;
  aktif: number;
  tutamac: boolean;
  bos: boolean;
  girdi: React.ReactNode;
};

export const TabloSatiri = memo(function TabloSatiri({ motor, r, kolonlar, boy, noEni, bas, son, aktif, tutamac, bos, girdi }: SatirOzellikleri) {
  const satir = motor.satirlar[r];
  return (
    <tr style={{ height: boy }}>
      <td className={s.no} data-r={r}>
        {r + 1}
      </td>
      {kolonlar.map((c, i) => {
        const st = motor.sutunlar[c];
        const yaziliyor = girdi && aktif === c;
        const v = bos ? "" : motor.goster(r, c);
        const sinif = [i === 0 && c === 0 && s.ilk, sayisal(st) && s.sayi, i >= bas && i <= son && s.sec, aktif === c && s.akt, (st.tip === "tarih" || st.k === "objekt" || st.k === "cari") && s.tekSatir, st.k in satir.a && s.deg, satir.kilit.includes(st.k) && s.kilitli, yaziliyor && s.yaziliyor];
        if (v === "X") sinif.push(s.kilitli);
        if (v === "#HATA") sinif.push(s.kotu);
        else if (st.tip === "hesap" && v) sinif.push(v === "0" ? s.iyi : s.kotu);
        else if (st.k === "objekt" || st.k === "cari") sinif.push(v === "İşlendi" ? s.iyi : v === "İşlenmedi" ? s.kotu : s.kilitli);
        const kose = tutamac && i === son;
        if (kose && !(i === 0 && c === 0)) sinif.push(s.gorece);
        return (
          <td key={c} className={sinif.filter(Boolean).join(" ")} style={i === 0 && c === 0 ? { left: noEni } : undefined} data-r={r} data-c={c}>
            {yaziliyor ? girdi : st.k === "odemeTuru" && v ? <span className={`${s.etiket} ${RENK.find(([e]) => v.startsWith(e))?.[1] ?? ""}`}>{v}</span> : v}
            {kose && !yaziliyor && <span className={s.tutamac} data-tutamac="1" />}
          </td>
        );
      })}
    </tr>
  );
});

// Başlık menüsü: sıralama ve değer süzgeci
export function SutunMenusu({ sutun, degerler, secili, yer, sirala, uygula }: { sutun: Sutun; degerler: string[]; secili: Set<string> | undefined; yer: { x: number; y: number }; sirala: (yon: 1 | -1) => void; uygula: (d: Set<string> | null) => void }) {
  const [ara, setAra] = useState("");
  const [isaretli, setIsaretli] = useState(() => new Set(secili ?? degerler));
  const gorunen = degerler.filter((d) => d.toLocaleLowerCase("tr").includes(ara.toLocaleLowerCase("tr")));
  const say = sayisal(sutun) || sutun.tip === "tarih";
  const hepsi = gorunen.every((d) => isaretli.has(d));
  return (
    <div className={s.menu} data-menu style={{ left: yer.x, top: yer.y }} role="dialog" aria-label={`${sutun.ad} sütunu`}>
      <button type="button" onClick={() => sirala(1)}>
        {say ? "Küçükten büyüğe sırala" : "A'dan Z'ye sırala"}
      </button>
      <button type="button" onClick={() => sirala(-1)}>
        {say ? "Büyükten küçüğe sırala" : "Z'den A'ya sırala"}
      </button>
      <input type="search" value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Değer ara" aria-label="Değer ara" autoFocus />
      <label>
        <input
          type="checkbox"
          checked={hepsi}
          onChange={() => {
            const y = new Set(isaretli);
            gorunen.forEach((d) => (hepsi ? y.delete(d) : y.add(d)));
            setIsaretli(y);
          }}
        />
        Hepsi
      </label>
      <div className={s.kaydir}>
        {gorunen.slice(0, 500).map((d) => (
          <label key={d}>
            <input
              type="checkbox"
              checked={isaretli.has(d)}
              onChange={() => {
                const y = new Set(isaretli);
                if (!y.delete(d)) y.add(d);
                setIsaretli(y);
              }}
            />
            <span className="min-w-0 break-words">{d || "(boş)"}</span>
          </label>
        ))}
      </div>
      <button
        type="button"
        onClick={() => {
          const y = new Set(ara ? gorunen.filter((d) => isaretli.has(d)) : isaretli);
          uygula(y.size === degerler.length ? null : y);
        }}
      >
        <b>Uygula</b>
      </button>
    </div>
  );
}

// B düzeni: seçili satırın dağılımı alt alta girilir, kalan kendiliğinden hesaplanır.
export function DagilimPaneli({ motor, r, yetkili, yaz }: { motor: Motor; r: number; yetkili: boolean; yaz: (k: string, metin: string) => boolean }) {
  const satir = motor.satirlar[r];
  if (!satir) return <aside className={s.yan}>Dağılımını görmek için bir satır seçin.</aside>;
  const fark = motor.deger(r, motor.sutunSirasi("fark"));
  const f = typeof fark === "number" ? fark : 0;
  const mu = motor.sutunSirasi("muvOdenecek");
  return (
    <aside className={s.yan} aria-label="Seçili satırın dağılımı">
      <h2 className="text-base font-semibold">{String(satir.v.muvekkil || satir.v.odeyen || satir.v.karsiTaraf || "Boş satır")}</h2>
      <p className="mb-1 text-white/65">{[satir.v.muvekkil ? satir.v.karsiTaraf : "", satir.v.dosyaNo].filter(Boolean).join(" · ")}</p>
      <b className="tabular-nums">{motor.goster(r, motor.sutunSirasi("tutar")) || "0"} TL geldi</b>
      {DAGILIM.map((k) => {
        const c = motor.sutunSirasi(k);
        const v = motor.goster(r, c);
        return (
          <label key={k}>
            {SUTUN.get(k)!.ad}
            <input
              key={`${satir.id}${v}`}
              defaultValue={v}
              readOnly={!yetkili}
              inputMode="decimal"
              data-panel={k}
              onFocus={(e) => e.target.select()}
              onKeyDown={(e) => {
                if (e.key !== "Enter" && e.key !== "Tab") return;
                const sira = DAGILIM.indexOf(k) + (e.shiftKey ? -1 : 1);
                if (!DAGILIM[sira]) return;
                e.preventDefault();
                const kap = e.currentTarget.closest("aside");
                e.currentTarget.blur();
                // Kayıttan sonra kutular yeniden çizilir; odak çizimden sonra verilir.
                requestAnimationFrame(() => kap?.querySelector<HTMLInputElement>(`[data-panel="${DAGILIM[sira]}"]`)?.focus());
              }}
              onBlur={(e) => {
                if (e.target.value.trim() === v) return;
                yaz(k, e.target.value);
                // Değer değiştiyse kutu yeni değeriyle yeniden çizilir; değişmediyse eski görünüm döner.
                e.target.value = v;
              }}
            />
          </label>
        );
      })}
      <p className="mt-3 font-medium" style={{ color: f === 0 ? "var(--success)" : "var(--foreground)" }}>
        {fark === null ? "Bir hücrede formül hatası var" : f > 0 ? `${sayiYaz(f)} TL dağıtılmadı` : f < 0 ? `${sayiYaz(-f)} TL fazla dağıtıldı` : "Tamamı dağıtıldı"}
      </p>
      {yetkili && f > 0 && (
        <button type="button" className={`${s.dugme} mt-2`} onClick={() => yaz("muvOdenecek", sayiYaz(motor.sayi(r, mu) + f))}>
          Kalanı müvekkile yaz
        </button>
      )}
    </aside>
  );
}

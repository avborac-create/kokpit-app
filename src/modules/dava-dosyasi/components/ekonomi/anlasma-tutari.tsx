"use client";

import { useState, type ReactNode } from "react";
import { Alan, Etiket, Girdi } from "@/core/ui/form";
import { ParaGirdisi } from "@/core/ui/para-girdisi";

const para = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY" });
const virgullu = (n: number) => String(n).replace(".", ",");
const sayi = (m: string) => (m ? Number(m.replace(",", ".")) : NaN);

function Secenek({ secili, onClick, children }: { secili: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={secili}
      onClick={onClick}
      className={`rounded-full border px-3 py-1 text-sm ${secili ? "border-[var(--accent)] bg-[var(--accent)] text-[#ffffff]" : "border-white/20 text-white/80 hover:bg-white/10"}`}
    >
      {children}
    </button>
  );
}

function Grup({ baslik, children }: { baslik: string; children: ReactNode }) {
  return (
    <div className="mb-4">
      <p className="mb-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-white/60">{baslik}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

// Anlasma ucreti, alanlar alt alta: hesaplama (sabit / nisbi), KDV, odeme kanali, Akdi Vekalet'e borc secenegi.
// Sunucuya hizmetBedeli ya da yuzde + matrah, kdv, kdvOrani, odemeKanaliId, borclandir gider.
export function AnlasmaUcreti(p: {
  kimlik: string;
  bedel: number | null;
  yuzde: number | null;
  matrah: number | null;
  kdvDahilMi: boolean;
  kdvOrani: number;
  kanallar: { id: string; etiket: string }[];
  kanalId: string;
  borcSecenegi: "yok" | "sor" | "yazilmis";
}) {
  const [nisbi, setNisbi] = useState(p.yuzde !== null);
  const [sabit, setSabit] = useState(p.bedel === null ? "" : String(p.bedel));
  const [oran, setOran] = useState(p.yuzde === null ? "" : virgullu(p.yuzde));
  const [deger, setDeger] = useState(p.matrah === null ? "" : String(p.matrah));
  const [dahil, setDahil] = useState(p.kdvDahilMi);
  const [kdv, setKdv] = useState(virgullu(p.kdvOrani));
  const [kanal, setKanal] = useState(p.kanalId);

  const girilen = nisbi ? (sayi(oran) * sayi(deger)) / 100 : sayi(sabit);
  const kdvOran = sayi(kdv) || 0;
  const belli = Number.isFinite(girilen) && girilen > 0;
  const toplam = dahil ? girilen : girilen * (1 + kdvOran / 100);
  const kdvsiz = toplam / (1 + kdvOran / 100);

  return (
    <div>
      <Grup baslik="Hesaplama">
        <Secenek secili={!nisbi} onClick={() => setNisbi(false)}>
          Sabit tutar
        </Secenek>
        <Secenek secili={nisbi} onClick={() => setNisbi(true)}>
          Nisbi (%)
        </Secenek>
      </Grup>
      {nisbi ? (
        <>
          <Alan>
            <Etiket htmlFor={`an-yuzde-${p.kimlik}`}>Nisbi oran (%)</Etiket>
            <Girdi id={`an-yuzde-${p.kimlik}`} name="yuzde" inputMode="decimal" required value={oran} onChange={(e) => setOran(e.target.value.replace(/[^0-9.,]/g, ""))} placeholder="10" />
          </Alan>
          <Alan>
            <Etiket htmlFor={`an-matrah-${p.kimlik}`}>Neyin yüzdesi (tutar)</Etiket>
            <ParaGirdisi id={`an-matrah-${p.kimlik}`} name="matrah" defaultValue={deger} onDegerDegisti={setDeger} />
          </Alan>
        </>
      ) : (
        <Alan>
          <Etiket htmlFor={`an-bedel-${p.kimlik}`}>Tutar</Etiket>
          <ParaGirdisi id={`an-bedel-${p.kimlik}`} name="hizmetBedeli" defaultValue={sabit} onDegerDegisti={setSabit} />
        </Alan>
      )}

      <Grup baslik="KDV">
        <Secenek secili={dahil} onClick={() => setDahil(true)}>
          KDV dahil
        </Secenek>
        <Secenek secili={!dahil} onClick={() => setDahil(false)}>
          KDV hariç
        </Secenek>
      </Grup>
      <input type="hidden" name="kdv" value={dahil ? "dahil" : "haric"} />
      <Alan>
        <Etiket htmlFor={`an-kdv-${p.kimlik}`}>KDV oranı (%)</Etiket>
        <Girdi id={`an-kdv-${p.kimlik}`} name="kdvOrani" inputMode="decimal" value={kdv} onChange={(e) => setKdv(e.target.value.replace(/[^0-9.,]/g, ""))} />
      </Alan>
      <div className="mb-4 rounded-xl border border-white/15 p-3 text-sm text-white/75" aria-live="polite">
        {belli ? (
          <dl className="grid grid-cols-[1fr_auto] gap-y-1 tabular-nums">
            <dt>KDV’siz</dt>
            <dd className="text-right">{para.format(kdvsiz)}</dd>
            <dt>KDV</dt>
            <dd className="text-right">{para.format(toplam - kdvsiz)}</dd>
            <dt className="text-base font-semibold text-white">Toplam</dt>
            <dd className="text-right text-base font-semibold text-white">{para.format(toplam)}</dd>
          </dl>
        ) : nisbi ? (
          "Tutar henüz belli değilse boş bırakın; girilmesi için görev açılır."
        ) : (
          "Tutar girince toplam burada görünür."
        )}
      </div>

      <Grup baslik="Ödeme kanalı">
        {p.kanallar.map((k) => (
          <Secenek key={k.id} secili={kanal === k.id} onClick={() => setKanal(kanal === k.id ? "" : k.id)}>
            {k.etiket}
          </Secenek>
        ))}
      </Grup>
      <input type="hidden" name="odemeKanaliId" value={kanal} />

      {p.borcSecenegi === "sor" && (
        <label className="mb-4 flex items-start gap-2.5 rounded-xl border border-white/15 p-3 text-sm text-white">
          <input type="checkbox" name="borclandir" className="mt-0.5 size-4 accent-[var(--accent)]" />
          <span>
            Akdi Vekalet hesabını borçlandır
            {belli && <b className="tabular-nums"> · {para.format(toplam)}</b>}
          </span>
        </label>
      )}
      {p.borcSecenegi === "yazilmis" && (
        <p className="mb-4 text-sm text-[#ffb340]">Borç Akdi Vekalet’e yazılmış. Tutarı değiştirirseniz hesaptaki borcu da düzeltin.</p>
      )}
    </div>
  );
}

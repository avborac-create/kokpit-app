import Link from "next/link";
import type { CMKDosyaEki, CMKNufusKisisi } from "@prisma/client";
import { MuvekkilBilgileri } from "@/modules/cmk-dosyalari/components/muvekkil-bilgileri";
import { DOSYA_DURUMU_ETIKETLERI } from "@/modules/cmk-dosyalari/lib/sabitler";

// CMK'ya OZGU ek modul: dosya karti her turde ayni (Kunye/Icerik/Vekil/Agac...); yalniz tur=CMK Dosyasi
// olan dosyalarda bu blok ek olarak gorunur (CMK bilgileri, muvekkil nufus bilgileri, dosya ozeti).

/** Not satirlarini "ETIKET: metin" diye ayirir; etiketsiz satirlar duz metin kalir. */
function notSatirlari(notlar: string) {
  return notlar
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      const m = s.match(/^([A-ZÇĞİÖŞÜ0-9][A-ZÇĞİÖŞÜ0-9 /.\-]{1,30}?(?: \([^)]{1,25}\))?):\s+(.*)$/);
      return m ? { etiket: m[1], metin: m[2] } : { etiket: "", metin: s };
    });
}

function DosyaOzeti({ notlar }: { notlar: string }) {
  const satirlar = notSatirlari(notlar);
  return (
    <details className="glass mb-4 rounded-2xl text-sm text-white/75">
      <summary className="flex cursor-pointer select-none items-center justify-between gap-3 rounded-2xl px-4 py-3 text-white/90 hover:bg-white/5">
        <span className="font-medium">Dosya özeti</span>
        <span className="text-xs text-white/45">{satirlar.length} başlık · açmak/kapatmak için tıklayın</span>
      </summary>
      <dl className="max-h-[50vh] space-y-2 overflow-y-auto px-4 pb-4 pt-1">
        {satirlar.map((s, i) => (
          <div key={i} className="grid gap-x-3 border-t border-white/10 pt-2 sm:grid-cols-[11rem_1fr]">
            <dt className="text-xs font-semibold uppercase tracking-wide text-[#6db8ff]">{s.etiket}</dt>
            <dd className="leading-relaxed">{s.metin}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

function Satir({ baslik, children }: { baslik: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-white/45">{baslik}</dt>
      <dd className="break-words text-white">{children}</dd>
    </div>
  );
}

export function CMKEkModulu({ dosyaId, ek, kisiler }: { dosyaId: string; ek: CMKDosyaEki | null; kisiler: CMKNufusKisisi[] }) {
  return (
    <div className="min-w-0">
      <div className="glass mb-4 rounded-2xl p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-white/65">CMK Bilgileri</h3>
          <Link href={`/kokpit/cmk-dosyalari/${dosyaId}/duzenle`} className="text-sm text-[#6db8ff] hover:underline">
            CMK bilgilerini düzenle
          </Link>
        </div>
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <Satir baslik="CMK durumu">{ek ? DOSYA_DURUMU_ETIKETLERI[ek.cmkDurumu] : "—"}</Satir>
          <Satir baslik="TCKN">{ek?.tckn ? <span className="select-all font-mono">{ek.tckn}</span> : "—"}</Satir>
          <Satir baslik="Telefon">{ek?.telefon ?? "—"}</Satir>
          <Satir baslik="SMS gönderilebilir">{ek?.smsGonderilebilirMi ? "Evet" : "Hayır"}</Satir>
          <Satir baslik="CMK görevlendirmesi">{ek?.cmkGorevlendirmeVarMi === false ? "Yok" : "Var"}</Satir>
          <Satir baslik="Hüküm">{ek?.hukum ?? "—"}</Satir>
          <Satir baslik="Ceza miktarı">{ek?.cezaMiktari ?? "—"}</Satir>
        </dl>
      </div>
      <MuvekkilBilgileri dosyaId={dosyaId} kisiler={kisiler} nufusNotu={ek?.nufusNotu ?? null} />
      {ek?.notlar && <DosyaOzeti notlar={ek.notlar} />}
    </div>
  );
}

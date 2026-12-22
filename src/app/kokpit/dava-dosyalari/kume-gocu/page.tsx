import Link from "next/link";
import { notFound } from "next/navigation";
import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";
import { kumeGocPlani } from "@/modules/dava-dosyasi/lib/kume-goc";
import { KumeGocuOnayi } from "@/modules/dava-dosyasi/components/kume-gocu-onayi";

export default async function KumeGocuSayfasi() {
  const kullanici = await mevcutKullanici();
  if (!kullanici || kullanici.rol !== "YONETICI") notFound();
  const plan = await kumeGocPlani();
  const toplam = plan.agaclar.length + plan.tekliKumeler.length;

  return (
    <div className="max-w-4xl pt-3 text-white">
      <Link href="/kokpit/dava-dosyalari" className="text-sm text-[#6db8ff] hover:underline">← Dosyalar</Link>
      <h1 className="mb-1 mt-2 text-2xl font-semibold tracking-tight">Ana/alt dosyalardan Dosya Kümesi&apos;ne geçiş</h1>
      <p className="mb-4 text-sm text-white/65">
        Aşağıdaki liste <b>yalnızca bir önizlemedir; henüz hiçbir kayıt değişmedi</b>. Ana dosya lider, alt dosyalar üye olur. Dosya numaraları (KN-57A gibi),
        dosyalar, cari hareketler ve ana/alt bağı <b>olduğu gibi kalır</b>; yalnız küme üyeliği ve lider işaretlenir. Her değişiklik kümenin geçmişine yazılır;
        yanlış taşınan dosya, kartındaki &quot;Mevcut dosyayı kümeye ekle&quot; ile eski kümesine döndürülebilir.
      </p>

      {toplam === 0 ? (
        <p className="rounded-xl border border-emerald-400/40 bg-emerald-400/10 p-3 text-sm text-emerald-200">Yapılacak geçiş yok; tüm ana/alt dosyalar kümeye geçmiş.</p>
      ) : (
        <>
          <h2 className="mb-2 text-lg font-semibold">1. Ana/alt dosya ağaçları ({plan.agaclar.length})</h2>
          {plan.agaclar.length === 0 && <p className="mb-4 text-sm text-white/55">Yok.</p>}
          <ul className="mb-6 space-y-2">
            {plan.agaclar.map((a) => (
              <li key={a.anaId} className="rounded-xl border border-white/10 bg-white/[0.04] p-3 text-sm">
                <p className="font-semibold">{a.yeniKume ? "Yeni küme kurulacak" : "Küme"}: {a.kumeAdi}{a.yeniKume && <span className="ml-2 text-xs font-normal text-white/50">(müvekkil torbasına dokunulmaz; dosyalar yeni kümeye alınır)</span>}</p>
                <p className="text-white/80">
                  <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-xs font-semibold text-amber-300">★ Lider</span>{" "}
                  {a.anaNo} · {a.anaKonu}{" "}
                  <span className="text-xs text-white/50">{a.liderAtanacak ? "(ana dosya, lider yapılacak)" : "(lider zaten seçili, değişmez)"}</span>
                </p>
                {a.altlar.map((x) => (
                  <p key={x.id} className="ml-4 text-white/80">
                    <span className="rounded-full bg-sky-400/15 px-2 py-0.5 text-xs font-semibold text-sky-300">Üye</span> {x.no} · {x.konu}{" "}
                    <span className="text-xs text-white/50">
                      {x.atlanir ? `(atlanır: ${x.atlanir})` : x.tasinacak ? `(şu an: ${x.mevcutKume ?? "kümesiz"} kümesinde, bu kümeye taşınacak)` : "(zaten bu kümede)"}
                    </span>
                  </p>
                ))}
              </li>
            ))}
          </ul>

          <h2 className="mb-2 text-lg font-semibold">2. Tek dosyalı kümelerde lider ataması ({plan.tekliKumeler.length})</h2>
          <p className="mb-2 text-sm text-white/55">Kümede yalnız bir dosya olduğu için lider o dosya olur.</p>
          <ul className="mb-6 max-h-72 space-y-1 overflow-y-auto text-sm">
            {plan.tekliKumeler.map((k) => (
              <li key={k.kumeId} className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-1.5">
                {k.kumeAdi} → <b>{k.dosyaNo}</b> · {k.konu}
              </li>
            ))}
          </ul>
          <KumeGocuOnayi />
        </>
      )}
    </div>
  );
}

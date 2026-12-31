import { mevcutKullanici } from "@/core/auth/mevcut-kullanici";

const ARAC_ADRESI = "https://emrahkaratay.av.tr/infaz-hesaplama/";

// Araclar > Infaz Hesaplama: simdilik dis araca baglanti. Bu sayfada veri girilmez/saklanmaz;
// yanlis hesap riski icin sonuc, 5275 sayili Kanun ve muddetnameyle karsilastirilarak teyit edilmelidir.
export default async function InfazHesaplamaSayfasi() {
  if (!(await mevcutKullanici())) return null;
  return (
    <div className="flex max-w-2xl flex-col gap-4 pt-3">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white md:text-2xl md:font-semibold">İnfaz Hesaplama</h1>
        <p className="mt-1 text-sm text-white/55">Hükümlünün cezasını ne zaman tamamlayacağını ve koşullu salıverilme, denetimli serbestlik tarihlerini hesaplayan araç.</p>
      </div>
      <div className="glass flex flex-col gap-3 rounded-2xl p-4">
        <p className="text-sm text-white/80">
          Bu araç Av. Emrah Karatay ve meslektaşları tarafından hazırlanmış ve yayınlanmıştır. Hesabı hangi kriterlere göre yaptığını sonuç ekranında açıklar. Kokpit’ten ayrı bir sitede, yeni sekmede açılır.
        </p>
        <a
          href={ARAC_ADRESI}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 w-fit items-center rounded-lg bg-white/15 px-4 py-2.5 text-sm font-medium text-white hover:bg-white/25"
        >
          İnfaz hesaplama aracını aç
        </a>
        <p className="text-xs text-white/50">
          Dikkat: Sonuç, 5275 sayılı Ceza ve Güvenlik Tedbirlerinin İnfazı Hakkında Kanun ve müddetnameyle karşılaştırılarak teyit edilmelidir. Kokpit bu sitede girdiğiniz bilgileri görmez ve saklamaz.
        </p>
      </div>
    </div>
  );
}

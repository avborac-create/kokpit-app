import { Alan, Etiket, Girdi } from "@/core/ui/form";
import { ParaGirdisi } from "@/core/ui/para-girdisi";
import { GonderButonu } from "@/core/ui/gonder-butonu";
import { OdemeAlanlari } from "@/modules/dava-dosyasi/components/odeme-alanlari";

export function KarsiTarafAlacagiFormu({
  action,
  odemeGirebilir,
}: {
  action: (formData: FormData) => void;
  // Para girisi (odendi) yalniz finans yetkilisinde.
  odemeGirebilir: boolean;
}) {
  return (
    <form action={action} className="glass grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-3">
      <Alan>
        <Etiket htmlFor="ktaTutar">Tutar</Etiket>
        <ParaGirdisi id="ktaTutar" name="tutar" required />
      </Alan>
      <div className="sm:col-span-2">
        <Alan>
          <Etiket htmlFor="ktaAciklama">Açıklama</Etiket>
          <Girdi id="ktaAciklama" name="aciklama" required placeholder="İcra vekalet ücreti vb." />
        </Alan>
      </div>
      {odemeGirebilir && <OdemeAlanlari onEk="kta" />}
      <div className="sm:col-span-3">
        <GonderButonu>Alacak Kaydı Ekle</GonderButonu>
      </div>
    </form>
  );
}

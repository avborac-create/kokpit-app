"use client";

import { Alan, Etiket, Girdi, Secim } from "@/core/ui/form";
import { GonderButonu } from "@/core/ui/gonder-butonu";
import { HataliForm, type FormEylemi } from "@/modules/dava-dosyasi/components/ekonomi/hatali-form";
import { ParaGirdisi } from "@/core/ui/para-girdisi";

const bugun = () => new Date().toISOString().slice(0, 10);

// Dosya Kapak Hesabi: borcu azaltan kayit (müvekkil ödemesi, karşı taraf tahsilatı, indirim) tek formdan girilir.
export function KapakHesabiFormu({
  action,
  dosyaId,
  hesaplar,
}: {
  action: FormEylemi;
  dosyaId: string;
  hesaplar: { id: string; etiket: string }[];
}) {
  return (
    <HataliForm action={action} className="glass grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-2 md:grid-cols-3">
      <input type="hidden" name="dosyaId" value={dosyaId} />
      <Alan>
        <Etiket htmlFor="kh-hesap">Hangi borç</Etiket>
        <Secim id="kh-hesap" name="hesapId" required defaultValue={hesaplar[0]?.id}>
          {hesaplar.map((h) => (
            <option key={h.id} value={h.id}>
              {h.etiket}
            </option>
          ))}
        </Secim>
      </Alan>
      <Alan>
        <Etiket htmlFor="kh-kaynak">Borcu ne azaltıyor</Etiket>
        <Secim id="kh-kaynak" name="kaynak" required defaultValue="karsi">
          <option value="karsi">Karşı taraf tahsilatı</option>
          <option value="muvekkil">Müvekkil ödemesi</option>
          <option value="indirim">İndirim</option>
        </Secim>
      </Alan>
      <Alan>
        <Etiket htmlFor="kh-tarih">Tarih</Etiket>
        <Girdi id="kh-tarih" name="tarih" type="date" required defaultValue={bugun()} />
      </Alan>
      <Alan>
        <Etiket htmlFor="kh-tutar">Tutar</Etiket>
        <ParaGirdisi id="kh-tutar" name="tutar" required />
      </Alan>
      <Alan>
        <Etiket htmlFor="kh-aciklama">Açıklama (isteğe bağlı)</Etiket>
        <Girdi id="kh-aciklama" name="aciklama" placeholder="ör. 2. taksit, pazarlık indirimi" />
      </Alan>
      <div className="flex items-end">
        <GonderButonu>Borçtan düş</GonderButonu>
      </div>
    </HataliForm>
  );
}

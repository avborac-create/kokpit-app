"use client";

import { useActionState } from "react";
import { Girdi, Secim } from "@/core/ui/form";
import { GonderButonu } from "@/core/ui/gonder-butonu";
import { TelefonGirdisi } from "@/core/ui/telefon-girdisi";
import { ilgiliKisiEkle, type IlgiliKisiEkleSonucu } from "./actions";
import { EkBilgiSatirlari } from "./ek-bilgi-satirlari";
import { SifatGirdisi } from "./sifat-girdisi";

export function IlgiliKisiEkleFormu({ dosyaId, adaylar }: { dosyaId: string; adaylar: { id: string; adSoyadUnvan: string }[] }) {
  const [durum, eylem] = useActionState(ilgiliKisiEkle.bind(null, dosyaId), undefined as IlgiliKisiEkleSonucu);
  return (
    <form key={durum?.tamam ?? 0} action={eylem} className="mt-2 grid gap-2 sm:grid-cols-2">
      <Secim name="musteriId" defaultValue="">
        <option value="">Kişi / kayıt seç… (ya da aşağıya yaz)</option>
        {adaylar.map((a) => <option key={a.id} value={a.id}>{a.adSoyadUnvan}</option>)}
      </Secim>
      <SifatGirdisi />
      <Girdi name="yeniAd" placeholder="Listede yoksa adını elle yaz (yeni kayıt açılır)" />
      <Secim name="yeniTip" defaultValue="gercek_kisi">
        <option value="gercek_kisi">Gerçek kişi</option>
        <option value="tuzel_kisi">Tüzel kişi (şirket)</option>
      </Secim>
      <TelefonGirdisi name="telefon" aria-label="Telefon" />
      <Girdi name="eposta" type="email" placeholder="E-posta" />
      <EkBilgiSatirlari />
      {durum?.hata && <p role="alert" className="sm:col-span-2 text-sm text-[#ff8a8a]">{durum.hata}</p>}
      <div className="sm:col-span-2"><GonderButonu>Ekle</GonderButonu></div>
    </form>
  );
}

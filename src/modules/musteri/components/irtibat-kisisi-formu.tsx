import { Alan, Etiket, Girdi, MetinAlani } from "@/core/ui/form";
import { TelefonGirdisi } from "@/core/ui/telefon-girdisi";
import { GonderButonu } from "@/core/ui/gonder-butonu";

export function IrtibatKisisiFormu({ action }: { action: (formData: FormData) => void }) {
  return (
    <form action={action} className="grid grid-cols-1 gap-x-3 sm:grid-cols-2 [&>div]:min-w-0 [&_.mb-4]:!mb-2">
      <Alan>
        <Etiket htmlFor="adSoyad">Ad Soyad</Etiket>
        <Girdi id="adSoyad" name="adSoyad" required />
      </Alan>
      <Alan>
        <Etiket htmlFor="unvanGorev">Unvan / Görev</Etiket>
        <Girdi id="unvanGorev" name="unvanGorev" placeholder="Genel Müdür, Muhasebe vb." />
      </Alan>
      <Alan>
        <Etiket htmlFor="telefon">Telefon</Etiket>
        <TelefonGirdisi id="telefon" name="telefon" />
      </Alan>
      <Alan>
        <Etiket htmlFor="eposta">E-posta</Etiket>
        <Girdi id="eposta" name="eposta" type="email" />
      </Alan>
      <div className="sm:col-span-2">
        <Alan>
          <Etiket htmlFor="konuBasligi">Hangi Konularda İrtibat Kurulmalı</Etiket>
          <Girdi
            id="konuBasligi"
            name="konuBasligi"
            placeholder="Sözleşme onayları, fatura/tahsilat vb."
          />
        </Alan>
      </div>
      <div className="sm:col-span-2">
        <Alan>
          <Etiket htmlFor="notlar">Notlar</Etiket>
          <MetinAlani id="notlar" name="notlar" rows={1} />
        </Alan>
      </div>
      <div className="mb-2 flex items-center gap-2 sm:col-span-2">
        <input
          type="checkbox"
          id="birincilMi"
          name="birincilMi"
          className="h-4 w-4 rounded border-white/20 bg-transparent accent-[var(--accent)]"
        />
        <label htmlFor="birincilMi" className="text-sm text-white/70">
          Birincil (ilk) irtibat kişisi
        </label>
      </div>
      <div className="sm:col-span-2">
        <GonderButonu>Kişiyi Ekle</GonderButonu>
      </div>
    </form>
  );
}

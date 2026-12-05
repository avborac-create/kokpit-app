"use client";

import { useRef, useState } from "react";

export type FormEylemi = (formData: FormData) => void | Promise<void | { hata?: string }>;

// Sunucu eylemi {hata} dondururse mesaj formun altinda gosterilir (sayfa cokmez) ve yazilanlar silinmez.
export function HataliForm({ action, children, ...ozellikler }: Omit<React.ComponentProps<"form">, "action" | "onReset"> & { action: FormEylemi }) {
  const [hata, setHata] = useState<string | null>(null);
  const hataVar = useRef(false);

  async function calistir(formData: FormData) {
    hataVar.current = false;
    setHata(null);
    const sonuc = await action(formData);
    if (sonuc && sonuc.hata) {
      hataVar.current = true;
      setHata(sonuc.hata);
    }
  }

  return (
    // React islem bitince formu sifirlar; hata varsa sifirlama iptal edilir.
    <form {...ozellikler} action={calistir} onReset={(e) => hataVar.current && e.preventDefault()}>
      {children}
      {hata && (
        <p role="alert" className="col-span-full w-full text-sm text-[#ff7a70]">
          Kaydedilmedi: {hata}
        </p>
      )}
    </form>
  );
}

"use client";

// "Tarih teyidi gerekli": tarihi kesin bilinmeyen kayitlarda giris tarihi yazilir,
// kayit bu isaretle isaretlenir; tarih netlesince Duzenle'den kutu kaldirilir.

// Formda tarihin altina konan kucuk onay kutusu.
// Duzenleme formunda "tarihTeyitForm" gizli alani, kutunun kaldirilmasinin da kaydedilmesini saglar.
export function TarihTeyitKutusu({ varsayilan = false, duzenleme = false }: { varsayilan?: boolean; duzenleme?: boolean }) {
  return (
    <label className="col-span-full flex cursor-pointer items-center gap-2 text-xs text-white/60">
      {duzenleme && <input type="hidden" name="tarihTeyitForm" value="1" />}
      <input type="checkbox" name="tarihTeyit" value="1" defaultChecked={varsayilan} className="h-4 w-4 cursor-pointer accent-[var(--accent)]" />
      Tarih kesin değil, sonradan teyit edilecek
    </label>
  );
}

// Defter satirinda yer kaplamayan kucuk saat simgesi; ustune gelince aciklama cikar.
export function TarihTeyitSimgesi() {
  return (
    <span
      role="img"
      aria-label="Tarih teyidi gerekli"
      title="Tarih teyidi gerekli"
      className="ml-1 inline-block cursor-help align-middle text-[#ffb340]"
    >
      <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <circle cx="8" cy="8" r="6.2" />
        <path d="M8 4.5V8l2.4 1.6" strokeLinecap="round" />
      </svg>
    </span>
  );
}

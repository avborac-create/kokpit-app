"use client";

import type { PointerEvent as ReactPointerEvent } from "react";

// Surukle-birak siralama (fare ve parmak). Surukleme sirasinda React'i yeniden cizdirmez; hedefi dogrudan DOM'da isaretler.
// Satir: data-surukle-id. Grup kapsayicisi: data-surukle-grup (grup anahtari).
export function surukleBaslat(e: ReactPointerEvent<HTMLElement>, id: string, birak: (grup: string, ids: string[], kaynakGrup: string) => void) {
  if (e.button !== 0) return;
  e.preventDefault();
  const tutamak = e.currentTarget;
  const satir = tutamak.closest<HTMLElement>("[data-surukle-id]");
  const kaynak = tutamak.closest<HTMLElement>("[data-surukle-grup]");
  if (!satir || !kaynak) return;
  tutamak.setPointerCapture?.(e.pointerId);
  satir.style.opacity = "0.45";
  let grup: HTMLElement | null = null;
  let hedef: HTMLElement | null = null;
  let sonra = false;
  // Tablo satirinda golge gorunmez; hucreler isaretlenir.
  const isaretle = (el: HTMLElement, v: string) => (el.tagName === "TR" ? ([...el.children] as HTMLElement[]) : [el]).forEach((x) => (x.style.boxShadow = v));
  const temizle = () => {
    if (hedef) isaretle(hedef, "");
    if (grup) grup.style.outline = "";
  };
  let kaydirici: HTMLElement | null = satir.parentElement;
  while (kaydirici && !(kaydirici.scrollHeight > kaydirici.clientHeight && /(auto|scroll)/.test(getComputedStyle(kaydirici).overflowY))) kaydirici = kaydirici.parentElement;

  const tasi = (o: PointerEvent) => {
    // Ekranin kenarina gelince sayfa kayar.
    const kay = o.clientY < 90 ? -14 : o.clientY > window.innerHeight - 110 ? 14 : 0;
    if (kay) (kaydirici ?? window).scrollBy(0, kay);
    temizle();
    const alt = document.elementFromPoint(o.clientX, o.clientY);
    grup = alt?.closest<HTMLElement>("[data-surukle-grup]") ?? null;
    hedef = alt?.closest<HTMLElement>("[data-surukle-id]") ?? null;
    if (hedef === satir) hedef = null;
    if (hedef) {
      const r = hedef.getBoundingClientRect();
      sonra = o.clientY > r.top + r.height / 2;
      isaretle(hedef, `inset 0 ${sonra ? "-3px" : "3px"} 0 var(--accent)`);
    } else if (grup && grup !== kaynak) grup.style.outline = "2px solid var(--accent)";
  };
  const bitir = (o: PointerEvent) => {
    tutamak.removeEventListener("pointermove", tasi);
    tutamak.removeEventListener("pointerup", bitir);
    tutamak.removeEventListener("pointercancel", bitir);
    satir.style.opacity = "";
    temizle();
    if (o.type === "pointercancel" || !grup || (!hedef && grup === kaynak)) return;
    const ids = [...grup.querySelectorAll<HTMLElement>("[data-surukle-id]")].map((x) => x.dataset.surukleId!).filter((x) => x !== id);
    const n = hedef ? ids.indexOf(hedef.dataset.surukleId!) + (sonra ? 1 : 0) : ids.length;
    ids.splice(n, 0, id);
    birak(grup.dataset.surukleGrup!, ids, kaynak.dataset.surukleGrup!);
  };
  tutamak.addEventListener("pointermove", tasi);
  tutamak.addEventListener("pointerup", bitir);
  tutamak.addEventListener("pointercancel", bitir);
}

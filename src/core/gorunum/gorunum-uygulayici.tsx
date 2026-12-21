"use client";

import { useLayoutEffect } from "react";
import {
  GORUNUM_COOKIE_ADI,
  GORUNUM_COOKIE_OMRU_SN,
  SOL_PANEL_ANAHTARI,
  etkinTema,
  gorunumuBirlestir,
  gorunumuCozumle,
  type GorunumTercihi,
} from "./sabitler";

export function cookieGorunumunuOku(): GorunumTercihi {
  const eslesme = document.cookie.match(new RegExp(`(?:^|; )${GORUNUM_COOKIE_ADI}=([^;]*)`));
  return gorunumuCozumle(eslesme ? decodeURIComponent(eslesme[1]) : null);
}

export function solPaneliOku(): "kompakt" | "normal" {
  try {
    // Kompakt secenegi arayuzden kaldirildi (21 Ara 2026); eski kayitli deger silinmez ama uygulanmaz.
    void localStorage.getItem(SOL_PANEL_ANAHTARI);
    return "normal";
  } catch {
    return "normal";
  }
}

export function solPaneliUygula(yogunluk: "kompakt" | "normal") {
  if (yogunluk === "normal") document.documentElement.setAttribute("data-sol", "normal");
  else document.documentElement.removeAttribute("data-sol");
}

export function solPaneliKaydet(yogunluk: "kompakt" | "normal") {
  try {
    localStorage.setItem(SOL_PANEL_ANAHTARI, yogunluk);
  } catch {
    // localStorage erisilemez - bu oturumda gecerli kalir
  }
  solPaneliUygula(yogunluk);
}

export function gorunumuUygula(tercih: GorunumTercihi) {
  const sistemAcikMi = window.matchMedia("(prefers-color-scheme: light)").matches;
  const kok = document.documentElement;
  kok.setAttribute("data-tema", etkinTema(tercih.tema, sistemAcikMi));
  // Cam efekti kaldirildi: yuzeyler her zaman duz (bkz. globals.css "kapali").
  kok.setAttribute("data-cam", "kapali");
  kok.setAttribute("data-palet", tercih.palet);
  if (tercih.punto.startsWith("p")) {
    // Esnek punto: ozel yuzde dogrudan kok yazi boyutuna baglanir.
    kok.setAttribute("data-punto", "ozel");
    kok.style.setProperty("--punto-yuzde", `${tercih.punto.slice(1)}%`);
  } else {
    kok.setAttribute("data-punto", tercih.punto);
    kok.style.removeProperty("--punto-yuzde");
  }
  kok.setAttribute("data-logo", tercih.logo);
  solPaneliUygula(solPaneliOku());
  durumCubugunuBoya(kok);
}

// iOS'ta saatin/pilin oldugu ust serit <meta theme-color> ile boyanir. Sabit
// renk, secilen palete (ve acik/koyu temaya) uymayip ust sabit seritle arada
// renk basamagi olusturuyordu; bu yuzden her gorunum degisiminde paletin
// yuzey rengiyle guncellenir (acik/koyu ayri meta'lar tek renge indirilir).
function durumCubugunuBoya(kok: HTMLElement) {
  const renk = getComputedStyle(kok).getPropertyValue("--background-2").trim();
  if (!renk) return;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    m.removeAttribute("media");
    m.setAttribute("content", renk);
  });
}

export function gorunumCookiesiniYaz(tercih: GorunumTercihi) {
  document.cookie = `${GORUNUM_COOKIE_ADI}=${encodeURIComponent(gorunumuBirlestir(tercih))}; path=/; max-age=${GORUNUM_COOKIE_OMRU_SN}; SameSite=Lax`;
}

// Ilk boyamayi <head> icindeki satir ici betik yapar. Bu bilesen iki is gorur:
// (1) gelistirme modunda React Strict Mode <html> niteliklerini sifirladiginda
// yeniden uygular, (2) tema "sistem" ise isletim sistemi ayari degisince
// (gece/gunduz gecisi) kendiliginden guncellenir.
export function GorunumUygulayici() {
  useLayoutEffect(() => {
    gorunumuUygula(cookieGorunumunuOku());

    const sorgu = window.matchMedia("(prefers-color-scheme: light)");
    const degisince = () => {
      const tercih = cookieGorunumunuOku();
      if (tercih.tema === "sistem") gorunumuUygula(tercih);
    };
    sorgu.addEventListener("change", degisince);
    return () => sorgu.removeEventListener("change", degisince);
  }, []);

  return null;
}

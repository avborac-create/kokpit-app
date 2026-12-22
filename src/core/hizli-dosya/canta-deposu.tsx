"use client";

import { useEffect, useSyncExternalStore } from "react";
import { YildizDugmesi } from "./yildiz-dugmesi";

type Liste = "HIZLI" | "SIK";
type Oge = { id: string; liste: Liste };

// Cantadaki dosyalarin istemci tarafi kopyasi: kenar cubugu sunucudan gelen listeyi buraya yazar;
// satir ve ust cubuk yildizlari ayni kaynaktan okur, boylece her yerdeki yildiz birbiriyle uyumlu kalir.
let ogeler: Oge[] = [];
const dinleyiciler = new Set<() => void>();

export function cantaDeposunuYaz(yeni: Oge[]) {
  const ayni = yeni.length === ogeler.length && yeni.every((o, i) => o.id === ogeler[i].id && o.liste === ogeler[i].liste);
  if (ayni) return;
  ogeler = yeni;
  dinleyiciler.forEach((f) => f());
}

function abone(f: () => void) {
  dinleyiciler.add(f);
  return () => void dinleyiciler.delete(f);
}

function useCantaOgeleri() {
  return useSyncExternalStore(abone, () => ogeler, () => ogeler);
}

// Kenar cubugu bilesenine konur: sunucu verisini depoya yazar.
export function CantaDeposuYazici({ dosyalar }: { dosyalar: Oge[] }) {
  useEffect(() => {
    cantaDeposunuYaz(dosyalar.map((d) => ({ id: d.id, liste: d.liste })));
  }, [dosyalar]);
  return null;
}

// Dosya listelerindeki satirda kucuk yildiz: dosyayi acmadan Hizli Dosya / Sik Kullanilan'a ekler.
export function SatirYildizi({ dosyaId }: { dosyaId: string }) {
  const tum = useCantaOgeleri();
  const listeler = tum.filter((o) => o.id === dosyaId).map((o) => o.liste);
  return (
    <span className="shrink-0" onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()}>
      <YildizDugmesi dosyaId={dosyaId} listeler={listeler} kucuk />
    </span>
  );
}

// Ust cubuk: acik bir dosya (kart, evraklar, masraf vb.) varken her sayfada yildiz.
export function UstCubukYildizi({ yol }: { yol: string }) {
  const m = /^\/kokpit\/(?:dava-dosyalari|cmk-dosyalari)\/([^/]+)/.exec(yol);
  const id = m?.[1];
  const tum = useCantaOgeleri();
  if (!id || ["yeni", "gruplar", "avukat-sapkasi", "karar-sonrasi-takip"].includes(id)) return null;
  const listeler = tum.filter((o) => o.id === id).map((o) => o.liste);
  return <YildizDugmesi key={id} dosyaId={id} listeler={listeler} sagaHizala />;
}

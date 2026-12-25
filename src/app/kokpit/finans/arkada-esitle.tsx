"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { bayatlariEsitle } from "@/modules/tahsilat/lib/kaynak-actions";

// Tahsilat Tablosu'ndan beslenen ekranlar açılınca, son eşitleme yarım saatten eskiyse Sheet arka planda yenilenir.
export function ArkadaEsitle() {
  const router = useRouter();
  const denendi = useRef(false);
  const [calisiyor, setCalisiyor] = useState(false);
  useEffect(() => {
    if (denendi.current) return;
    denendi.current = true;
    const t = setTimeout(() => {
      setCalisiyor(true);
      bayatlariEsitle()
        .then((r) => r.degisti && router.refresh())
        .catch(() => undefined)
        .finally(() => setCalisiyor(false));
    }, 0);
    return () => {
      clearTimeout(t);
      denendi.current = false;
    };
  }, [router]);
  return calisiyor ? (
    <p role="status" className="mb-2 text-xs text-white/50">
      Google Sheets denetleniyor…
    </p>
  ) : null;
}

"use client";

import { Girdi } from "@/core/ui/form";

// Tarih kutusu: kutuya çift tıklanınca takvim açılır (yazarak girme de aynen çalışır).
export function TarihGirdisi(props: Omit<React.ComponentProps<"input">, "type">) {
  return (
    <Girdi
      {...props}
      type="date"
      onDoubleClick={(e) => {
        try {
          e.currentTarget.showPicker();
        } catch {
          /* tarayıcı desteklemiyorsa yazarak girmeye devam edilir */
        }
      }}
    />
  );
}

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Excel ile masraf aktarimi (.xlsx) icin server action govde siniri
    serverActions: { bodySizeLimit: "5mb" },
  },
  // Vercel "Functions Storage" siniri: Prisma'nin edge/wasm calisma dosyalari
  // (her veritabani turu icin ayri, toplam ~55 MB) Node fonksiyonlarinda
  // kullanilmiyor; her fonksiyon paketine girmesinler.
  outputFileTracingExcludes: {
    "/*": [
      "./node_modules/@prisma/client/runtime/query_engine_bg.*",
      "./node_modules/@prisma/client/runtime/query_compiler_bg.*",
    ],
  },
};

export default nextConfig;

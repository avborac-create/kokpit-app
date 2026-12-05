import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Excel ile masraf aktarimi (.xlsx) icin server action govde siniri
    serverActions: { bodySizeLimit: "5mb" },
  },
  // Vercel "Functions Storage" siniri: Node fonksiyonlari Prisma icin yalniz
  // .prisma/client/index.js + runtime/library.js + sorgu motorunu kullanir;
  // edge / wasm / binary / react-native calisma dosyalari pakete girmesin.
  outputFileTracingExcludes: {
    "/*": [
      "./node_modules/.prisma/client/{edge.js,wasm.js,query_engine_bg.*,wasm-*.mjs}",
      "./node_modules/@prisma/client/runtime/{binary,client,edge,edge-esm,react-native,wasm-compiler-edge,wasm-engine-edge}.{js,mjs}",
      "./node_modules/@prisma/client/runtime/{query_engine_bg,query_compiler_bg}.*",
      "./node_modules/@prisma/client/runtime/library.mjs",
    ],
  },
};

export default nextConfig;

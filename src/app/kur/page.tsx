import { KurulumRehberi } from "./kurulum-rehberi";

export const metadata = { title: "Kokpit'i Kur | Eces Hukuk Bürosu" };

// Herkese açık kurulum sayfası: giriş gerektirmez (proxy.ts'te muaf).
export default function KurSayfasi() {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-8">
      <div className="glass-strong w-full max-w-md rounded-3xl p-8 shadow-[0_20px_60px_-15px_rgba(0,0,0,0.6)]">
        <h1 className="mb-1 text-2xl font-semibold tracking-tight text-white">Kokpit&apos;i Kur</h1>
        <p className="mb-6 text-sm text-white/50">Eces Hukuk Bürosu · bir kez kurulur, kendiliğinden güncellenir</p>
        <KurulumRehberi />
      </div>
    </div>
  );
}

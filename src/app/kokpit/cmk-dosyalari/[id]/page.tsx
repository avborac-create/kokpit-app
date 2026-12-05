import { redirect } from "next/navigation";

// CMK dosyalari artik diger yargi dosyalariyla ayni dosya kartini kullanir (eski adresler/yer imleri buraya duser).
export default async function CMKDosyasiSayfasi({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/kokpit/dava-dosyalari/${id}`);
}

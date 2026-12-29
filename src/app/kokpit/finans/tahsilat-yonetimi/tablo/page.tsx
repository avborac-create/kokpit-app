import { TabloEkrani, type TabloSorgusu } from "./tablo-ekrani";

export const dynamic = "force-dynamic";
// Büyük Sheet'in ilk aktarımı bir dakikaya yaklaşabilir.
export const maxDuration = 60;

export default async function GenelTahsilatTablosuSayfasi({ searchParams }: { searchParams: Promise<TabloSorgusu> }) {
  return <TabloEkrani liste="GENEL" p={await searchParams} />;
}

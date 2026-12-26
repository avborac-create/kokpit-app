import { TabloEkrani, type TabloSorgusu } from "../tablo/tablo-ekrani";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export default async function SigortaTahsilatTablosuSayfasi({ searchParams }: { searchParams: Promise<TabloSorgusu> }) {
  return <TabloEkrani liste="SIGORTA" p={await searchParams} />;
}

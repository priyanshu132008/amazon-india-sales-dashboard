import DashboardClient from "@/components/DashboardClient";
import salesDataJson from "@/data/salesData.json";
import type { OrderRecord } from "@/types/sales";

export default function Page() {
  const orders = salesDataJson as OrderRecord[];
  return <DashboardClient orders={orders} />;
}

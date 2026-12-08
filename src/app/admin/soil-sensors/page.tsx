import { redirect } from "next/navigation";
import { getAKEBOAdmin } from "@/lib/admin-auth";
import { AdminSoilSensors } from "@/components/admin-soil-sensors";

export const dynamic = "force-dynamic";

export default async function AdminSoilSensorsPage() {
  const admin = await getAKEBOAdmin();
  if (!admin) redirect("/");
  return <AdminSoilSensors adminEmail={admin.email} />;
}

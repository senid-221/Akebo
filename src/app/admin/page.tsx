import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth";
import { isAKEBOAdminEmail, isAKEBOAgricultureOfficialEmail } from "@/lib/admin-auth";
import { AdminDashboard } from "@/components/admin-dashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/");
  const sensorAdmin = isAKEBOAdminEmail(user.email);
  const agricultureOfficial = isAKEBOAgricultureOfficialEmail(user.email);
  if (!sensorAdmin && !agricultureOfficial) redirect("/");
  return <AdminDashboard adminEmail={user.email} sensorAdmin={sensorAdmin} agricultureOfficial={agricultureOfficial} />;
}

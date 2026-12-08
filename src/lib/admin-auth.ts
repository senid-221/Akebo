import { getAuthenticatedUser } from "@/lib/auth";

export function isAKEBOAdminEmail(email: string): boolean {
  return (process.env.AKEBO_ADMIN_EMAILS ?? "")
    .split(",")
    .map(value => value.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.trim().toLowerCase());
}

export async function getAKEBOAdmin() {
  const user = await getAuthenticatedUser();
  if (!user || !isAKEBOAdminEmail(user.email)) return null;
  return user;
}

export function isAKEBOAgricultureOfficialEmail(email: string): boolean {
  return (process.env.AKEBO_AGRI_INTELLIGENCE_ADMINS ?? "")
    .split(",")
    .map(value => value.trim().toLowerCase())
    .filter(Boolean)
    .includes(email.trim().toLowerCase());
}

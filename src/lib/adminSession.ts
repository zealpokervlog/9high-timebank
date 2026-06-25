import { cookies } from "next/headers";
import { ADMIN_SESSION_COOKIE, isValidAdminSessionToken } from "@/lib/adminAuth";

export async function isAdminSessionValid(): Promise<boolean> {
  const store = await cookies();
  return isValidAdminSessionToken(store.get(ADMIN_SESSION_COOKIE)?.value);
}

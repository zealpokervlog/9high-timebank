import { redirect } from "next/navigation";
import { isAdminSessionValid } from "@/lib/adminSession";

export default async function AdminProtectedLayout({ children }: { children: React.ReactNode }) {
  const authorized = await isAdminSessionValid();
  if (!authorized) {
    redirect("/admin/login");
  }
  return <>{children}</>;
}

import { createHash } from "node:crypto";

export const ADMIN_SESSION_COOKIE = "admin_session";

export function isValidAdminPassword(password: string) {
  const expected = process.env.ADMIN_PASSWORD;
  return Boolean(expected) && password === expected;
}

export function adminSessionToken() {
  const password = process.env.ADMIN_PASSWORD ?? "";
  return createHash("sha256").update(`9high-timebank-admin:${password}`).digest("hex");
}

export function isValidAdminSessionToken(token: string | undefined) {
  if (!token) return false;
  return token === adminSessionToken();
}

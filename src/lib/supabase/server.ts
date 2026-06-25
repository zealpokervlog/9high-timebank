import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/types/db";

/**
 * Service Role キーを使うサーバー専用クライアント。
 * Route Handler / Server Action からのみ呼び出すこと(クライアントバンドルに混ぜない)。
 */
export function getSupabaseServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceRoleKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY が設定されていません。.env.example を参考に .env.local を作成してください。"
    );
  }

  return createClient<Database>(url, serviceRoleKey, {
    auth: { persistSession: false },
  });
}

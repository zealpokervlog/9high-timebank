import { NextResponse } from "next/server";

/**
 * ブラウザから直接SupabaseのレスポンスヘッダーDateを読むとCORSでブロックされるため、
 * 自分のサーバー(同一オリジン)を経由してSupabaseの時刻を中継する。
 */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (url && anonKey) {
    try {
      const beforeMs = Date.now();
      const res = await fetch(`${url}/rest/v1/events?select=id&limit=1`, {
        headers: { apikey: anonKey },
        cache: "no-store",
      });
      const afterMs = Date.now();
      const dateHeader = res.headers.get("date");
      if (dateHeader) {
        const supabaseMs = Date.parse(dateHeader);
        const roundTripMs = afterMs - beforeMs;
        return NextResponse.json({ serverTimeMs: supabaseMs - roundTripMs / 2 });
      }
    } catch {
      // フォールバックへ
    }
  }

  return NextResponse.json({ serverTimeMs: Date.now() });
}

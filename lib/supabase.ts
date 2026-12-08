import { createClient } from "@supabase/supabase-js";

// 앱은 publishable(공개) 키만 쓴다. 권한은 Supabase RLS로 지킨다. (decisions.md 결정 1)
export function createSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY가 없어요. .env.local을 확인하세요.");
  }
  return createClient(url, key, { auth: { persistSession: false } });
}

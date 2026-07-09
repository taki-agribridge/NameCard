import "server-only";
import { createClient } from "@supabase/supabase-js";

// service_role キーを使うクライアント。このファイル以外で service_role を扱わないこと
export function createAdminClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } },
  );
}

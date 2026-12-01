import type { SupabaseClient } from "@supabase/supabase-js";

export type UserClaims = { id: string; email: string; aal: string | null };

// ログイン中のユーザーを JWT の署名検証で確かめる。
// getUser() は毎回 Supabase Auth サーバーへ問い合わせるが、getClaims() は署名鍵（JWKS）を
// キャッシュして手元で検証するため速い（Supabase の非対称鍵を使っている場合。対称鍵なら getUser 相当）。
// パスワード変更など、Auth サーバー上の最新状態が要る処理では従来どおり getUser() を使う。
export async function getUserClaims(
  supabase: Pick<SupabaseClient, "auth">,
): Promise<UserClaims | null> {
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  const { claims } = data;
  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : "",
    aal: typeof claims.aal === "string" ? claims.aal : null,
  };
}

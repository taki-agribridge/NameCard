import { NextResponse, type NextRequest } from "next/server";
import { getUserClaims } from "@/lib/supabase/claims";
import { createProxyClient } from "@/lib/supabase/proxy";

// 認証ガード（docs/03 §7）。Next.js 16 では middleware を proxy と呼ぶ
export async function proxy(request: NextRequest) {
  const { supabase, getResponse } = createProxyClient(request);
  const path = request.nextUrl.pathname;

  // getUser() は毎リクエスト Auth サーバーへ往復するため、JWT の署名検証（getClaims）で代える
  const user = await getUserClaims(supabase);

  const redirectTo = (dest: string) => {
    const url = request.nextUrl.clone();
    url.pathname = dest;
    url.search = "";
    return NextResponse.redirect(url);
  };

  if (!user) {
    return path === "/login" ? getResponse() : redirectTo("/login");
  }

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

  // nextLevel が aal1 のまま = 検証済みファクター未登録
  if (aal?.nextLevel === "aal1") {
    return path === "/mfa/enroll" ? getResponse() : redirectTo("/mfa/enroll");
  }

  if (aal?.currentLevel !== "aal2") {
    return path === "/mfa/verify" ? getResponse() : redirectTo("/mfa/verify");
  }

  if (path === "/login" || path.startsWith("/mfa")) {
    return redirectTo("/");
  }

  return getResponse();
}

export const config = {
  // 静的アセットと /auth/*（OAuth コールバック・招待受諾・パスワード設定）は対象外。
  // /auth/set-password は MFA 登録前に通す必要があるため、ページ側でセッション有無を確認する
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico|logo-ab\\.png|auth/).*)"],
};

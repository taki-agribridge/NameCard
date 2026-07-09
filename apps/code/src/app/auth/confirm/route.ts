import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

// 招待メールのリンク受け口。Supabase のメールテンプレートを
// {{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite に設定して使う
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  if (!tokenHash || !type) return NextResponse.redirect(`${origin}/login?error=invite`);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error || !data.user) {
    return NextResponse.redirect(`${origin}/login?error=invite`);
  }

  return NextResponse.redirect(`${origin}/auth/set-password`);
}

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Google OAuth コールバック（docs/03 §4.1）
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  if (!code) return NextResponse.redirect(`${origin}/login?error=auth`);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) {
    return NextResponse.redirect(`${origin}/login?error=auth`);
  }

  const email = data.user.email ?? "";
  const domain = (process.env.NEXT_PUBLIC_ALLOWED_GOOGLE_DOMAIN ?? "").toLowerCase();
  if (!domain || !email.toLowerCase().endsWith(`@${domain}`)) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/login?error=domain`);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!profile) {
    const displayName =
      (data.user.user_metadata.full_name as string | undefined) || email.split("@")[0];
    await supabase.from("profiles").insert({ id: data.user.id, display_name: displayName });
  }

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const next = aal?.nextLevel === "aal2" ? "/mfa/verify" : "/mfa/enroll";
  return NextResponse.redirect(`${origin}${next}`);
}

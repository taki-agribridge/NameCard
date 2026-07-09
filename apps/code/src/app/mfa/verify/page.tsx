import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth-card";
import { logout } from "@/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { MfaCodeForm } from "@/components/mfa-code-form";

export default async function MfaVerifyPage() {
  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const verified = factors?.totp.find((f) => f.status === "verified");
  if (!verified) redirect("/mfa/enroll");

  return (
    <AuthCard title="2段階認証">
      <div className="flex flex-col gap-5">
        <p className="text-sm leading-relaxed text-muted">
          認証アプリに表示されている 6桁コードを入力してください。
        </p>
        <MfaCodeForm factorId={verified.id} />
        <p className="text-xs leading-relaxed text-faint">
          機種変更などでコードを表示できない場合は管理者に連絡してください。
        </p>
        <form action={logout} className="text-center">
          <button type="submit" className="text-xs text-primary hover:underline">
            別のアカウントでログイン
          </button>
        </form>
      </div>
    </AuthCard>
  );
}

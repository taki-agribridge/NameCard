"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

// 招待メールのリンク受け口。Supabase 標準テンプレート（カスタム SMTP なし）では
// 検証後にトークンが URL フラグメントで渡されるため、クライアント側でセッションを確立する。
// カスタムテンプレート（?token_hash=...&type=invite）にも対応する。
export default function ConfirmPage() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    const hash = new URLSearchParams(window.location.hash.slice(1));
    const query = new URLSearchParams(window.location.search);

    const run = async () => {
      if (hash.get("error")) return false;

      const accessToken = hash.get("access_token");
      const refreshToken = hash.get("refresh_token");
      if (accessToken && refreshToken) {
        const { error } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        return !error;
      }

      const tokenHash = query.get("token_hash");
      const type = query.get("type") as EmailOtpType | null;
      if (tokenHash && type) {
        const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
        return !error;
      }

      const code = query.get("code");
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(code);
        return !error;
      }

      return false;
    };

    run().then((ok) => {
      if (ok) {
        router.replace("/auth/set-password");
      } else {
        setFailed(true);
        router.replace("/login?error=invite");
      }
    });
  }, [router]);

  return (
    <main className="flex flex-1 items-center justify-center p-8">
      <p className="text-sm text-muted">
        {failed ? "ログイン画面へ移動します..." : "招待を確認しています..."}
      </p>
    </main>
  );
}

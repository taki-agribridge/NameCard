"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error: string } | null;

export async function login(_prev: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) {
    return { error: "メールアドレスとパスワードを入力してください" };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "メールアドレスまたはパスワードが違います" };

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  redirect(aal?.nextLevel === "aal2" ? "/mfa/verify" : "/mfa/enroll");
}

export async function signInWithGoogle(): Promise<FormState> {
  const supabase = await createClient();
  const h = await headers();
  const origin = h.get("origin") ?? `https://${h.get("host")}`;

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${origin}/auth/callback`,
      // hd はアカウント選択画面の絞り込みヒント。実際の拒否は /auth/callback で行う
      queryParams: { hd: process.env.NEXT_PUBLIC_ALLOWED_GOOGLE_DOMAIN ?? "" },
    },
  });
  if (error || !data.url) return { error: "Google ログインを開始できませんでした" };
  redirect(data.url);
}

export async function logout(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export type EnrollResult =
  | { factorId: string; qrCode: string; secret: string }
  | { error: string };

export async function enrollTotp(): Promise<EnrollResult> {
  const supabase = await createClient();

  // 登録を中断した未検証ファクターが残っていると再 enroll が失敗するため先に削除する
  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const factor of factors?.all ?? []) {
    if (factor.status === "unverified") {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
  }

  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp" });
  if (error || !data) return { error: "2段階認証の登録を開始できませんでした" };
  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret };
}

export async function verifyMfa(factorId: string, code: string): Promise<FormState> {
  const supabase = await createClient();
  // challenge + verify を 1 回で実行（分割時と同一の挙動）
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return { error: "コードが正しくありません" };
  redirect("/");
}

export async function setPassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) return { error: "パスワードは8文字以上にしてください" };
  if (password !== confirm) return { error: "確認用パスワードが一致しません" };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: "パスワードを設定できませんでした" };
  redirect("/mfa/enroll");
}

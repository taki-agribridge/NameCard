import { AuthCard } from "@/components/auth-card";
import { LoginForm } from "./login-form";

const ERROR_MESSAGES: Record<string, string> = {
  domain: "会社の Google アカウントでログインしてください",
  auth: "ログインに失敗しました。もう一度お試しください",
  invite: "招待リンクが無効です。管理者に再送を依頼してください",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <AuthCard title="ログイン">
      <LoginForm initialError={error ? ERROR_MESSAGES[error] : undefined} />
    </AuthCard>
  );
}

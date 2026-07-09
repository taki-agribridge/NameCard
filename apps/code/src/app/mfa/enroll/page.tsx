import { AuthCard } from "@/components/auth-card";
import { EnrollForm } from "./enroll-form";

export default function MfaEnrollPage() {
  return (
    <AuthCard title="2段階認証の設定">
      <EnrollForm />
    </AuthCard>
  );
}

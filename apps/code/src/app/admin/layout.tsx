import { Header } from "@/components/header";
import { requireAdmin } from "@/lib/admin-guard";

export const metadata = { title: "ユーザー管理 | アグリブリッジ 名刺管理" };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <>
      <Header />
      <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</div>
    </>
  );
}

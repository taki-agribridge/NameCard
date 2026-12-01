import Image from "next/image";
import Link from "next/link";
import { logout } from "@/actions/auth";
import { LinkPending } from "@/components/top-progress";
import { getUserClaims } from "@/lib/supabase/claims";
import { createClient } from "@/lib/supabase/server";

export async function Header() {
  const supabase = await createClient();
  const user = await getUserClaims(supabase);

  let displayName = "";
  let isAdmin = false;
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("display_name, role")
      .eq("id", user.id)
      .single();
    displayName = profile?.display_name ?? "";
    isAdmin = profile?.role === "admin";
  }

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-white">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-3 sm:gap-3 sm:px-4">
        <Link href="/" className="flex min-w-0 items-center gap-2">
          <Image src="/logo-ab.png" alt="" width={28} height={28} className="shrink-0" />
          <span className="truncate text-sm font-black text-primary sm:text-base">
            アグリブリッジ 名刺管理
          </span>
          <LinkPending />
        </Link>
        <div className="flex-1" />
        <Link
          href="/cards/new"
          className="flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-cta px-3 text-sm font-bold text-white hover:opacity-90 sm:px-4"
        >
          <span aria-hidden>＋</span>
          <span className="hidden sm:inline">新規登録</span>
          <span className="sm:hidden">登録</span>
          <LinkPending />
        </Link>
        {isAdmin && (
          <Link
            href="/admin"
            className="shrink-0 whitespace-nowrap text-sm font-bold text-primary hover:underline"
          >
            管理
            <LinkPending />
          </Link>
        )}
        <div className="flex shrink-0 items-center gap-2 border-l border-line pl-2 sm:pl-3">
          <Link
            href="/settings"
            title="アカウント設定"
            className="shrink-0 text-sm text-sub hover:text-ink hover:underline"
          >
            <span className="hidden max-w-32 truncate sm:inline">{displayName}</span>
            <span className="whitespace-nowrap sm:hidden">設定</span>
            <LinkPending />
          </Link>
          <form action={logout}>
            <button
              type="submit"
              className="whitespace-nowrap text-sm text-muted hover:text-ink"
            >
              ログアウト
            </button>
          </form>
        </div>
      </div>
    </header>
  );
}

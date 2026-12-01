import Link from "next/link";
import { NewCardFlow } from "@/components/new-card-flow";
import { LinkPending } from "@/components/top-progress";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "名刺登録 | アグリブリッジ 名刺管理" };

export default async function NewCardPage() {
  const supabase = await createClient();
  const { data: tags } = await supabase.from("tags").select("id, name").order("name");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <div className="flex items-center gap-3">
        <h1 className="flex-1 text-lg font-black text-primary">名刺登録</h1>
        <Link
          href="/cards/bulk"
          className="flex h-9 items-center rounded-lg border border-line bg-white px-3 text-sm text-sub hover:bg-paper"
        >
          まとめて登録（複数枚）
          <LinkPending />
        </Link>
      </div>
      <NewCardFlow allTags={tags ?? []} />
    </main>
  );
}

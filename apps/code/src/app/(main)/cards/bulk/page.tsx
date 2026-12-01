import { BulkCardFlow } from "@/components/bulk-card-flow";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "まとめて登録 | アグリブリッジ 名刺管理" };

export default async function BulkCardPage() {
  const supabase = await createClient();
  const { data: tags } = await supabase.from("tags").select("id, name").order("name");

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <h1 className="text-lg font-black text-primary">名刺をまとめて登録</h1>
      <BulkCardFlow allTags={tags ?? []} />
    </main>
  );
}

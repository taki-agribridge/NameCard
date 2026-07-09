import { NewCardFlow } from "@/components/new-card-flow";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "名刺登録 | アグリブリッジ 名刺管理" };

export default async function NewCardPage() {
  const supabase = await createClient();
  const { data: tags } = await supabase.from("tags").select("id, name").order("name");

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <h1 className="text-lg font-black text-primary">名刺登録</h1>
      <NewCardFlow allTags={tags ?? []} />
    </main>
  );
}

import { notFound } from "next/navigation";
import { updateCard } from "@/actions/cards";
import { CardForm } from "@/components/card-form";
import { createClient } from "@/lib/supabase/server";
import type { Card, Tag } from "@/lib/types";

export const metadata = { title: "名刺編集 | アグリブリッジ 名刺管理" };

type CardRow = Card & { card_tags: { tags: Tag | null }[] | null };

export default async function EditCardPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const [{ data, error }, { data: allTags }] = await Promise.all([
    supabase.from("cards").select("*, card_tags(tags(id, name))").eq("id", id).single(),
    supabase.from("tags").select("id, name").order("name"),
  ]);
  if (error || !data) notFound();

  const card = data as unknown as CardRow;
  const tags = (card.card_tags ?? [])
    .map((ct) => ct.tags)
    .filter((t): t is Tag => t !== null)
    .map((t) => t.name);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <h1 className="text-lg font-black text-primary">名刺編集</h1>
      <CardForm
        initial={{
          name: card.name,
          name_kana: card.name_kana ?? "",
          company: card.company,
          department: card.department ?? "",
          title: card.title ?? "",
          email: card.email ?? "",
          phone: card.phone ?? "",
          phone_mobile: card.phone_mobile ?? "",
          address: card.address ?? "",
          received_at: card.received_at ?? "",
          memo: card.memo ?? "",
          tags,
        }}
        allTags={allTags ?? []}
        imagePath={null}
        submit={updateCard.bind(null, card.id)}
        submitLabel="保存する"
        cancelHref={`/cards/${card.id}`}
      />
    </main>
  );
}

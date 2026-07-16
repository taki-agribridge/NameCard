import Link from "next/link";
import { notFound } from "next/navigation";
import { DeleteCardButton } from "@/components/delete-card-button";
import { formatDate, formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Card, Tag } from "@/lib/types";

export const metadata = { title: "名刺詳細 | アグリブリッジ 名刺管理" };

type CardRow = Card & {
  card_tags: { tags: Tag | null }[] | null;
  profiles: { display_name: string } | null;
};

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 border-b border-line-light py-2.5 last:border-b-0 sm:flex-row sm:items-baseline">
      <dt className="w-32 shrink-0 text-xs font-bold text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-sm text-ink">
        {value ?? <span className="text-faint">−</span>}
      </dd>
    </div>
  );
}

export default async function CardDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("cards")
    .select("*, card_tags(tags(id, name)), profiles(display_name)")
    .eq("id", id)
    .single();
  if (error || !data) notFound();

  const card = data as unknown as CardRow;
  const tags = (card.card_tags ?? [])
    .map((ct) => ct.tags)
    .filter((t): t is Tag => t !== null);

  let imageUrl: string | null = null;
  if (card.image_path) {
    const { data: signed } = await supabase.storage
      .from("card-images")
      .createSignedUrl(card.image_path, 3600);
    imageUrl = signed?.signedUrl ?? null;
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <div className="flex items-center gap-3">
        <h1 className="flex-1 text-lg font-black text-primary">名刺詳細</h1>
        <Link
          href={`/cards/${card.id}/edit`}
          className="flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-bold text-white hover:opacity-90"
        >
          編集
        </Link>
        <DeleteCardButton cardId={card.id} cardName={card.name} />
      </div>

      {imageUrl && (
        <a href={imageUrl} target="_blank" rel="noreferrer" title="クリックで原寸表示">
          {/* eslint-disable-next-line @next/next/no-img-element -- 有効期限付き署名 URL のため next/image を使わない */}
          <img
            src={imageUrl}
            alt={`${card.name} の名刺画像`}
            className="max-h-72 rounded-xl border border-line bg-white object-contain"
          />
        </a>
      )}

      <dl className="rounded-xl border border-line bg-white px-4 py-2">
        <Row
          label="氏名"
          value={
            <>
              <span className="font-bold">{card.name}</span>
              {card.name_kana && <span className="ml-2 text-xs text-faint">{card.name_kana}</span>}
            </>
          }
        />
        <Row label="会社名" value={card.company} />
        <Row label="部署" value={card.department} />
        <Row label="役職" value={card.title} />
        <Row
          label="メールアドレス"
          value={
            card.email && (
              <a href={`mailto:${card.email}`} className="text-primary underline">
                {card.email}
              </a>
            )
          }
        />
        <Row
          label="電話番号（会社）"
          value={
            card.phone && (
              <a href={`tel:${card.phone}`} className="text-primary underline">
                {card.phone}
              </a>
            )
          }
        />
        <Row
          label="携帯番号"
          value={
            card.phone_mobile && (
              <a href={`tel:${card.phone_mobile}`} className="text-primary underline">
                {card.phone_mobile}
              </a>
            )
          }
        />
        <Row label="住所" value={card.address} />
        <Row label="受領日" value={card.received_at && formatDate(card.received_at)} />
        <Row
          label="タグ"
          value={
            tags.length > 0 && (
              <span className="flex flex-wrap gap-1">
                {tags.map((tag) => (
                  <span
                    key={tag.id}
                    className="rounded-full bg-accent-light px-2 py-0.5 text-xs text-accent"
                  >
                    {tag.name}
                  </span>
                ))}
              </span>
            )
          }
        />
        <Row
          label="メモ"
          value={card.memo && <span className="whitespace-pre-wrap">{card.memo}</span>}
        />
        <Row label="登録者" value={card.profiles?.display_name} />
        <Row label="作成日時" value={formatDateTime(card.created_at)} />
        <Row label="更新日時" value={formatDateTime(card.updated_at)} />
      </dl>

      <Link href="/" className="text-sm text-muted underline hover:text-ink">
        一覧へ戻る
      </Link>
    </main>
  );
}

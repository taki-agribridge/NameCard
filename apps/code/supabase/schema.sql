-- 名刺管理アプリ スキーマ（docs/03_詳細設計書.md §2）
-- Supabase SQL エディタで一括実行する

-- 表示名・ロールの保持（auth.users と 1:1）
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  role text not null default 'member' check (role in ('admin', 'member')),
  created_at timestamptz not null default now()
);

create table cards (
  id uuid primary key default gen_random_uuid(),
  -- ユーザー削除後も名刺は残す（登録者は「退職済みユーザー」表示）
  created_by uuid references profiles(id) on delete set null,
  image_path text,
  name text not null,
  name_kana text,
  company text not null,
  department text,
  title text,
  email text,
  phone text,
  phone_mobile text,
  address text,
  received_at date,
  memo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table tags (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table card_tags (
  card_id uuid not null references cards(id) on delete cascade,
  tag_id uuid not null references tags(id) on delete cascade,
  primary key (card_id, tag_id)
);

-- 検索用インデックス
create index idx_cards_name on cards (name);
create index idx_cards_company on cards (company);
create index idx_cards_created_at on cards (created_at desc);

-- 重複チェック用インデックス
create index idx_cards_email_lower on cards (lower(email)) where email is not null;
create index idx_cards_name_company on cards (name, company);

-- updated_at 自動更新
create or replace function set_updated_at() returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_cards_updated_at
  before update on cards
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------
-- RLS ポリシー
-- ---------------------------------------------------------------

alter table profiles  enable row level security;
alter table cards     enable row level security;
alter table tags      enable row level security;
alter table card_tags enable row level security;

-- 名刺・タグ: 認証済みユーザーは全操作可（社内共有前提）
create policy "authenticated all" on cards     for all to authenticated using (true) with check (true);
create policy "authenticated all" on tags      for all to authenticated using (true) with check (true);
create policy "authenticated all" on card_tags for all to authenticated using (true) with check (true);

-- profiles: 参照は全員可、作成・更新は自分の行のみ。削除ポリシーなし（service_role のみ）
create policy "profiles select"     on profiles for select to authenticated using (true);
create policy "profiles insert own" on profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles update own" on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- 列レベル権限: 一般ユーザーが更新できるのは display_name のみ（role の自己昇格を防止）
revoke update on profiles from authenticated;
grant update (display_name) on profiles to authenticated;

-- ---------------------------------------------------------------
-- Storage（名刺画像、非公開バケット）
-- ---------------------------------------------------------------

insert into storage.buckets (id, name, public) values ('card-images', 'card-images', false);

create policy "authenticated read"   on storage.objects for select to authenticated using (bucket_id = 'card-images');
create policy "authenticated insert" on storage.objects for insert to authenticated with check (bucket_id = 'card-images');
create policy "authenticated delete" on storage.objects for delete to authenticated using (bucket_id = 'card-images');

-- ---------------------------------------------------------------
-- ブートストラップ: 初代 admin の付与（初回ログイン後に手動実行）
-- update profiles set role = 'admin' where id = '<ユーザーID>';

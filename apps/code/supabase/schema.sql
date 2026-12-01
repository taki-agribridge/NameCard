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

-- 社員かどうか（aal2 かつ profiles に行がある）。DB 側でも 2段階認証を必須にする
-- （migrations/20261201_rls_members_aal2.sql の理由を参照）
-- security definer: profiles の RLS を経由せずに確かめる（ポリシーの再帰を避ける）
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
     and exists (select 1 from public.profiles p where p.id = (select auth.uid()));
$$;

revoke execute on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

-- 名刺・タグ: 社員（aal2 かつ profiles あり）は全操作可（社内共有前提）
create policy "members all" on cards     for all to authenticated
  using (public.is_member()) with check (public.is_member());
create policy "members all" on tags      for all to authenticated
  using (public.is_member()) with check (public.is_member());
create policy "members all" on card_tags for all to authenticated
  using (public.is_member()) with check (public.is_member());

-- profiles: 自分の行は aal1 でも参照可（Google ログイン直後のコールバック用）、他人の行は社員のみ。
-- 自分の行を作れるのは会社ドメインの Google アカウントだけ（招待ユーザーは管理画面が service_role で作る）。
-- ドメインを変えるときは NEXT_PUBLIC_ALLOWED_GOOGLE_DOMAIN と合わせてここも直す。
-- 削除ポリシーなし（service_role のみ）
create policy "profiles select" on profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_member());
create policy "profiles insert own" on profiles for insert to authenticated
  with check (
    id = (select auth.uid())
    and (select auth.jwt() -> 'app_metadata' ->> 'provider') = 'google'
    and lower(coalesce((select auth.jwt() ->> 'email'), '')) like '%@agri-bridge.co.jp'
  );
create policy "profiles update own" on profiles for update to authenticated
  using (id = (select auth.uid()) and public.is_member())
  with check (id = (select auth.uid()));

-- 列レベル権限: 一般ユーザーが更新できるのは display_name のみ（role の自己昇格を防止）
revoke update on profiles from authenticated;
grant update (display_name) on profiles to authenticated;

-- ---------------------------------------------------------------
-- Storage（名刺画像、非公開バケット）
-- ---------------------------------------------------------------

insert into storage.buckets (id, name, public) values ('card-images', 'card-images', false);

create policy "members read card-images"   on storage.objects for select to authenticated
  using (bucket_id = 'card-images' and public.is_member());
create policy "members insert card-images" on storage.objects for insert to authenticated
  with check (bucket_id = 'card-images' and public.is_member());
create policy "members delete card-images" on storage.objects for delete to authenticated
  using (bucket_id = 'card-images' and public.is_member());

-- ---------------------------------------------------------------
-- ブートストラップ: 初代 admin の付与（初回ログイン後に手動実行）
-- update profiles set role = 'admin' where id = '<ユーザーID>';

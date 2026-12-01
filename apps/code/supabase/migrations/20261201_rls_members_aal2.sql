-- 既存の DB に適用する差分（2026-12-01）
-- Supabase SQL エディタで一括実行する。新規構築は schema.sql（反映済み）を使う
--
-- 変更の理由:
--   旧ポリシーは「ログインしていれば誰でも全件」だった。2段階認証の済んでいない
--   セッション（aal1）や、社外の Google アカウントでも Supabase 上にユーザーが作られた時点で、
--   anon key と REST API を直接使えば名刺・画像を読み書きできた。
--   アプリ側の proxy による画面のガードだけに頼らず、DB 側でも次の 2 点を確かめる。
--     1. セッションが aal2（2段階認証済み）であること
--     2. profiles に行がある（＝管理者が招待した人、または会社ドメインの Google アカウント）こと
--   また、profiles の自分の行を作れるのは会社ドメインの Google アカウントだけにする
--   （招待ユーザーの行は管理画面が service_role で作る）。

-- 何度流しても同じ結果になる（既存ポリシーを消してから作り直す）
begin;

-- 社員かどうか（aal2 かつ profiles に行がある）
-- security definer: profiles の RLS を経由せずに確かめる（ポリシーの再帰を避ける）
create or replace function public.is_member() returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
     and exists (select 1 from public.profiles p where p.id = (select auth.uid()));
$$;

revoke execute on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

-- 名刺・タグ
drop policy if exists "authenticated all" on cards;
drop policy if exists "authenticated all" on tags;
drop policy if exists "authenticated all" on card_tags;
drop policy if exists "members all" on cards;
drop policy if exists "members all" on tags;
drop policy if exists "members all" on card_tags;

create policy "members all" on cards     for all to authenticated
  using (public.is_member()) with check (public.is_member());
create policy "members all" on tags      for all to authenticated
  using (public.is_member()) with check (public.is_member());
create policy "members all" on card_tags for all to authenticated
  using (public.is_member()) with check (public.is_member());

-- profiles
drop policy if exists "profiles select"     on profiles;
drop policy if exists "profiles insert own" on profiles;
drop policy if exists "profiles update own" on profiles;

-- 自分の行は aal1 でも読める（Google ログイン直後のコールバックが行の有無を確かめるため）
create policy "profiles select" on profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_member());

-- 自分の行を作れるのは会社ドメインの Google アカウントだけ
-- ドメインを変えるときは NEXT_PUBLIC_ALLOWED_GOOGLE_DOMAIN と合わせてここも直す
create policy "profiles insert own" on profiles for insert to authenticated
  with check (
    id = (select auth.uid())
    and (select auth.jwt() -> 'app_metadata' ->> 'provider') = 'google'
    and lower(coalesce((select auth.jwt() ->> 'email'), '')) like '%@agri-bridge.co.jp'
  );

create policy "profiles update own" on profiles for update to authenticated
  using (id = (select auth.uid()) and public.is_member())
  with check (id = (select auth.uid()));

-- Storage（名刺画像）
drop policy if exists "authenticated read"   on storage.objects;
drop policy if exists "authenticated insert" on storage.objects;
drop policy if exists "authenticated delete" on storage.objects;
drop policy if exists "members read card-images"   on storage.objects;
drop policy if exists "members insert card-images" on storage.objects;
drop policy if exists "members delete card-images" on storage.objects;

create policy "members read card-images"   on storage.objects for select to authenticated
  using (bucket_id = 'card-images' and public.is_member());
create policy "members insert card-images" on storage.objects for insert to authenticated
  with check (bucket_id = 'card-images' and public.is_member());
create policy "members delete card-images" on storage.objects for delete to authenticated
  using (bucket_id = 'card-images' and public.is_member());

commit;

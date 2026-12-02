# 名刺管理アプリ Supabase 作業手順書

- 作成日: 2026-12-01
- 版数: 1.0
- 対象: 本番の Supabase プロジェクトに対して人が手で行う作業（DB の変更・認証の設定・ユーザーの初期設定）
- 関連文書: 03_詳細設計書.md（DDL・RLS の定義）、06_管理画面_詳細設計書.md、`apps/code/README.md`（セットアップの概要）

アプリのコードは GitHub の main に push すると Vercel が反映する。**DB の変更は push では反映されない**ため、この手順書に沿って Supabase 側で別に作業する。

## 1. 作業の種類と使う手順

| やりたいこと | 手順 |
|------|------|
| 新しく Supabase プロジェクトを作る（試し用・作り直し） | 2 章 |
| 動いている DB に変更を当てる（`supabase/migrations/` に新しいファイルが増えたとき） | 3 章 |
| 当てた変更を戻す | 4 章 |
| 認証まわりの設定を確かめる | 5 章 |

### 適用済みの差分

`supabase/migrations/` のファイルを本番に当てたら、ここに記録する。

| ファイル | 内容 | 試し用で確認 | 本番に適用 | 作業者 |
|------|------|------|------|------|
| `20261201_rls_members_aal2.sql` | 名刺・タグ・画像を、2段階認証済みの社員だけに許可する | 2026-12-01（ローカルの Supabase で確認） | 2026-12-01 | 篠塚 |

## 2. 新しくプロジェクトを作る

1. Supabase で新しいプロジェクトを作る（リージョンは Tokyo）
2. SQL Editor を開き、`apps/code/supabase/schema.sql` の中身を全部貼って Run する
   - `schema.sql` は最新の状態に保ってあるので、`migrations/` のファイルは当てなくてよい
3. 5 章の認証の設定を行う
4. 次の値を控え（Project URL は `https://<プロジェクトID>.supabase.co` で、Project Settings → Data API か画面上端の「Connect」に出る。キーは Project Settings → API Keys の「Legacy API Keys」タブ）、Vercel またはローカルの `.env.local` に入れる
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - anon（public）key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - service_role key → `SUPABASE_SERVICE_ROLE_KEY`（サーバー専用。他人に渡さない）
5. アプリから自分のアカウントでログインし、2段階認証を登録する
6. SQL Editor で自分を管理者にする

```sql
-- 自分のユーザー ID は Authentication → Users で確かめる
update profiles set role = 'admin' where id = '<ユーザーID>';
```

## 3. 動いている DB に変更を当てる

### 3-1. 事前に

- 当てるファイルの冒頭のコメントで、何が変わるかを読む
- 可能なら、先に試し用のプロジェクト（2 章で作ったもの）に当てて、アプリで一通り操作して確かめる
- 本番のバックアップを確かめる: Database → Backups に前日以前のバックアップがあること（Free プランは自動バックアップの保持が短いので、心配なら Table Editor から `cards` を CSV で書き出しておく）

### 3-2. 当てる

1. 本番プロジェクトの SQL Editor を開き、New query
2. `apps/code/supabase/migrations/` の該当ファイルの中身を全部貼って Run する
   - 複数あるときはファイル名の日付順に 1 本ずつ
   - ファイルは `begin; … commit;` で囲んであるので、途中で失敗したら何も変わらない。エラーが出たら画面の文言を控えて止める
   - 同じファイルを 2 回流しても結果は同じになるように書いてある
3. 1 章の「適用済みの差分」の表に日付と作業者を書く

### 3-3. 当てたあとの確認

SQL Editor で次を流し、ポリシーの名前が下の表と一致することを確かめる。

```sql
select tablename, policyname
from pg_policies
where schemaname in ('public', 'storage')
order by tablename, policyname;
```

`20261201_rls_members_aal2.sql` を当てたあとの期待値:

| tablename | policyname |
|------|------|
| card_tags | members all |
| cards | members all |
| objects | members delete card-images |
| objects | members insert card-images |
| objects | members read card-images |
| profiles | profiles insert own |
| profiles | profiles select |
| profiles | profiles update own |
| tags | members all |

`authenticated all`・`authenticated read` など旧い名前が残っていたら失敗している。

続けてアプリで確かめる。

1. ログインし、2段階認証のコードを入れる
2. 名刺一覧が今までどおり表示される
3. 名刺の詳細で画像が表示される
4. 名刺を 1 枚登録できる（写真あり）、編集できる、削除できる
5. 管理者は管理画面（`/admin`）を開ける

一覧が空になった・画像が出ないときは 4 章で戻し、原因を調べる。

## 4. 戻す

`20261201_rls_members_aal2.sql` を戻す SQL（2026-07 時点の、ログインしていれば全件見える状態に戻る）。**戻すと 03_詳細設計書.md の RLS の節に書いた穴が開いた状態に戻る**ため、原因を直したらすぐ当て直す。

```sql
begin;

drop policy if exists "members all" on cards;
drop policy if exists "members all" on tags;
drop policy if exists "members all" on card_tags;
create policy "authenticated all" on cards     for all to authenticated using (true) with check (true);
create policy "authenticated all" on tags      for all to authenticated using (true) with check (true);
create policy "authenticated all" on card_tags for all to authenticated using (true) with check (true);

drop policy if exists "profiles select"     on profiles;
drop policy if exists "profiles insert own" on profiles;
drop policy if exists "profiles update own" on profiles;
create policy "profiles select"     on profiles for select to authenticated using (true);
create policy "profiles insert own" on profiles for insert to authenticated with check (id = auth.uid());
create policy "profiles update own" on profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists "members read card-images"   on storage.objects;
drop policy if exists "members insert card-images" on storage.objects;
drop policy if exists "members delete card-images" on storage.objects;
create policy "authenticated read"   on storage.objects for select to authenticated using (bucket_id = 'card-images');
create policy "authenticated insert" on storage.objects for insert to authenticated with check (bucket_id = 'card-images');
create policy "authenticated delete" on storage.objects for delete to authenticated using (bucket_id = 'card-images');

drop function if exists public.is_member();

commit;
```

## 5. 認証まわりの設定

ダッシュボードで設定する項目。DB の SQL では変わらないので、プロジェクトを作り直したときは全部やり直す。

| 場所 | 設定 | 理由 |
|------|------|------|
| Authentication → Sign In / Providers → Email | 有効。ただし新規登録（Allow new users to sign up / Enable email signups）は無効 | 招待した人だけがパスワードで入れるようにする |
| Authentication → Sign In / Providers → Google | 有効。Google Cloud Console で作った OAuth クライアントの ID とシークレットを入れる | 会社の Google アカウントでログインするため |
| Authentication → Multi-Factor | TOTP（App Authenticator）を有効 | 2段階認証を必須にしているため |
| Authentication → URL Configuration | Site URL に本番 URL。Redirect URLs に `<本番URL>/auth/callback`、`<本番URL>/auth/confirm`、`http://localhost:3000/auth/callback`、`http://localhost:3000/auth/confirm` | Google ログインと招待メールの戻り先 |
| Authentication → Emails | 標準テンプレート（英語）のまま。1 時間に 2 通まで | 文面を変えるにはカスタム SMTP が要る（README の既知の制約） |
| Project Settings → JWT Keys（Signing Keys） | 非対称鍵（ECC 推奨）に切り替える | アプリがログインの確認を手元で済ませられ、画面の表示が速くなる（08_一括登録・CSV出力・表示速度_設計書.md の 4-1）。切り替え後もしばらくは旧鍵で発行済みのトークンが有効なので、ログイン中の人が締め出されることはない |
| Project Settings → General | リージョンが Tokyo（ap-northeast-1）であること | Vercel の関数のリージョン（東京 hnd1）と揃える。離れていると画面が遅い（08 の 4-2） |

Google でのログインは、会社ドメイン以外のアカウントでも Supabase 上にユーザーが作られる（アプリがすぐログアウトさせる）。DB 側は 2026-12-01 の変更で、そうしたユーザーには何も見せないようにしてある。Authentication → Users に知らないユーザーが増えていたら削除してよい。

## 6. 自動化について

`supabase/migrations/` の当て込みは、Supabase CLI（`supabase db push`）と GitHub Actions で、main への push に合わせて自動で行うこともできる。2026-12-01 時点では次の理由で手作業にしている。

- 差分はまだ 1 本で、頻度が低い
- 試し用のプロジェクトがなく、自動で当てると確かめないまま本番が変わる
- 導入には、`supabase init` による設定ファイルの追加、ファイル名を CLI の形式（`YYYYMMDDHHMMSS_名前.sql`）に揃えること、本番に「当て済み」の記録を入れる作業（`supabase migration repair`）、GitHub にアクセストークンと DB パスワードを登録することが要る

差分が増えてきたら、試し用のプロジェクトを作り、「試し用には自動で当てる、本番は手動の承認を挟んで当てる」形で入れる。5 章のダッシュボードの設定は自動化の対象外とする。

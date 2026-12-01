# アグリブリッジ 名刺管理アプリ

社内の名刺を写真 OCR で登録・共有・検索する Next.js アプリ。仕様は `../../docs/` の設計書一式を正とする。

## 構成

- Next.js 16 (App Router, TypeScript) + Tailwind CSS v4
- Supabase (Postgres / Auth / Storage) — 認証は Google OAuth + メール/パスワード、MFA は TOTP 必須
- Claude API (Haiku, vision) — 名刺画像の項目抽出

設計書からの実装上の差異（機能は同一）:

- `src/middleware.ts` → `src/proxy.ts`（Next.js 16 で Middleware が Proxy に改称されたため）
- `tailwind.config.ts` → `src/app/globals.css` の `@theme`（Tailwind v4 の CSS ベース設定）

## 主な機能

- 名刺の写真から OCR で登録（1 枚ずつ / 30 枚までまとめて）、一覧・検索・タグ・編集・削除
- 一覧の検索結果や選んだ名刺の CSV 出力（Excel でそのまま開ける形式）
- 管理画面（ユーザーの招待・権限・無効化）

一括登録・CSV 出力・読み込み中の表示・表示速度の設計は `../../docs/08_一括登録・CSV出力・表示速度_設計書.md`。
**表示が遅いときは、まず同書 4-2 の Vercel と Supabase のリージョン・JWT 署名鍵を確かめる。**

## セットアップ

Supabase 側の作業（差分の当て方・確認・戻し方、ダッシュボードの設定）の詳細は `../../docs/07_Supabase作業手順書.md` を正とする。

1. Supabase プロジェクトを作成し、SQL エディタで `supabase/schema.sql` を適用
   - 既に動いている DB には `supabase/migrations/` の差分を日付順に適用する（2026-12-01: DB 側でも 2段階認証済みの社員だけに名刺・画像を見せる `20261201_rls_members_aal2.sql`）
2. Supabase ダッシュボードで以下を設定
   - Authentication → Providers: Google OAuth（Google Cloud Console のクライアント ID / シークレット）
   - Authentication → Sign In / Up: メールのセルフサインアップを無効化
   - MFA: TOTP を有効化
   - Authentication → URL Configuration: Site URL を本番 URL に設定し、Redirect URLs に `<本番URL>/auth/callback`・`<本番URL>/auth/confirm`・`http://localhost:3000/auth/callback`・`http://localhost:3000/auth/confirm` を追加（callback は Google ログイン、confirm は招待メールの戻り先）
3. `.env.local.example` をコピーして `.env.local` を作成し、値を設定
4. 依存関係のインストールと起動

```bash
npm install
npm run dev
```

5. 初代 admin の付与（初回ログイン後に SQL エディタで実行）

```sql
update profiles set role = 'admin' where id = '<ユーザーID>';
```

## 検証コマンド

```bash
npm run typecheck   # 型チェック
npm run lint        # ESLint
npm run test        # 単体テスト（vitest）
npm run build       # 本番ビルド
```

## デプロイ（Vercel）

- アグリブリッジの Vercel チーム（Agri-Bridge）のプロジェクト `namecard`。滝川さん個人の Vercel からの移管の手順と残りの作業は `docs/09_Vercel移管手順書.md`
- Root Directory: `apps/code`、関数のリージョン: 東京（hnd1。プロジェクトの設定）
- 環境変数: `.env.local.example` の 5 変数を設定（`SUPABASE_SERVICE_ROLE_KEY` と `ANTHROPIC_API_KEY` はサーバー専用）

## 既知の制約

- `npm audit --omit=dev` で残る 2 件（`source-map-js`・`baseline-browser-mapping`）はビルド時にだけ使う依存で、アプリ実行時には影響しない（2026-12-01 時点。Next.js 16.4.6）
- 会社ドメインのドメイン名は `NEXT_PUBLIC_ALLOWED_GOOGLE_DOMAIN` と `supabase/schema.sql` の `profiles insert own` ポリシーの 2 か所にある。変えるときは両方直す
- 無効化したユーザーも、発行済みのアクセストークンの有効期限（標準 1 時間）までは DB に届く。即時に止めたいときは削除する
- 名刺登録を確定せず離脱した場合、アップロード済み画像が Storage に残る（設計書どおり MVP では許容）
- 招待メールは Supabase 標準テンプレート（英語）のまま。文面のカスタマイズにはカスタム SMTP（例: Resend）の設定が必要。標準メーラーは送信レート制限が厳しいため、招待は少人数ずつ行うこと

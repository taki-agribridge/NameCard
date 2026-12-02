# 名刺管理アプリ Vercel 移管手順書

- 作成日: 2026-12-02
- 版数: 1.0
- 対象: 滝川さん個人の Vercel に置かれていた名刺管理アプリを、アグリブリッジの Vercel チーム（Agri-Bridge、Pro）へ移す作業
- 関連文書: 07_Supabase作業手順書.md（認証の設定）、08_一括登録・CSV出力・表示速度_設計書.md の 4-2（リージョン）

## 1. 方針

- 滝川さん個人のプロジェクトを「移す」のではなく、アグリブリッジのチームに**新しくプロジェクトを作り、切り替えてから古い方を消す**
  - 個人のプロジェクトに入っている API キー（特に OCR 用の `ANTHROPIC_API_KEY`）を会社のものに入れ替える機会にするため
  - Vercel の Hobby（個人の無料枠）は業務での利用を認めていないため、会社の Pro チームに置く
- URL は会社のサブドメイン `https://namecard.agri-bridge.co.jp` にする（農地管理アプリの `farm-map` と同じ形）
- DB（Supabase）はそのまま使う。データの移し替えは無い

## 2. 済ませた作業（2026-12-02、Claude）

| 作業 | 内容 |
|------|------|
| プロジェクトを作成 | Agri-Bridge チームに `namecard` |
| ビルドの設定 | Root Directory `apps/code`、Framework Preset Next.js |
| 関数のリージョン | 東京（hnd1）。試しの配置で、関数が hnd1 で動くことを確かめた |
| 環境変数 | `NEXT_PUBLIC_ALLOWED_GOOGLE_DOMAIN` = `agri-bridge.co.jp`（Production・Preview・Development） |
| ドメイン | `namecard.agri-bridge.co.jp` をプロジェクトに追加（DNS は未設定） |
| 試しの配置 | ビルドが通ることを確かめた。Supabase の環境変数が無いので、いまは開くとエラーになる（3 の①のあと配置し直せば直る） |
| GitHub との連携 | **できなかった**。リポジトリが滝川さん個人の GitHub アカウント（`taki-agribridge`）にあり、会社の Vercel チームから見えないため（3 の④） |

## 3. 残りの作業

### ① 環境変数を入れる（篠塚）

Vercel → Agri-Bridge → `namecard` → Settings → Environment Variables で、次の 4 つを Production と Preview に入れる。

| 名前 | 値の取り先 | 備考 |
|------|------|------|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<プロジェクトID>.supabase.co`。プロジェクト ID はダッシュボードのアドレス（`supabase.com/dashboard/project/<プロジェクトID>`）の末尾。画面上端の「Connect」や Project Settings → Data API にも出る | |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Project Settings → API Keys の「Legacy API Keys」タブの anon（public） | |
| `SUPABASE_SERVICE_ROLE_KEY` | 同じタブの service_role（Reveal で表示） | Sensitive にする。`NEXT_PUBLIC_` を付けない |
| `ANTHROPIC_API_KEY` | **会社の** Anthropic Console で新しく発行する | Sensitive にする。滝川さんのキーを使い回さない |

入れたら、手元の `NameCard` フォルダで次を実行して本番に配置し直す（GitHub と連携するまでの間は、更新のたびにこれを行う）。

```bash
npx vercel deploy --prod
```

### ② DNS を足す（篠塚）

お名前.com の DNS（agri-bridge.co.jp）に次の 1 行を足す。

| 種別 | ホスト名 | 値 |
|------|------|------|
| CNAME | `namecard` | `2c7b81dc0baa1d23.vercel-dns-016.com` |

足したあと、`npx vercel domains verify namecard.agri-bridge.co.jp --scope agri-bridge` で確かめる（数分〜1 時間ほどで反映）。

### ③ Supabase の戻り先を足す（篠塚）

Supabase → Authentication → URL Configuration で:

- Redirect URLs に `https://namecard.agri-bridge.co.jp/auth/callback` と `https://namecard.agri-bridge.co.jp/auth/confirm` を足す
- 切り替えが済んだら（⑤）、Site URL を `https://namecard.agri-bridge.co.jp` にし、古い URL の 2 行を消す

Google ログインの戻り先は Supabase なので、Google Cloud Console の設定は変えなくてよい。

### ④ GitHub のリポジトリを会社に移す（滝川さん・篠塚）

push で自動配置するには、Vercel の会社チームからリポジトリが見える必要がある。

1. 篠塚: 会社の GitHub Organization を作る（例: `agri-bridge`。無料プランでよい）
2. 滝川さん: GitHub の `taki-agribridge/NameCard` → Settings → Danger Zone → Transfer で、その Organization へ移す（Issue・履歴はそのまま移り、古い URL からは自動で転送される）
3. 篠塚: Vercel → `namecard` → Settings → Git → Connect Git Repository で、移したリポジトリを選ぶ。GitHub に Vercel のアプリを入れるよう求められたら、その Organization に入れる。Production Branch は `main`
4. 手元の `git remote` を新しい URL に直す（`git remote set-url origin https://github.com/<組織名>/NameCard.git`）

④ が済むまでは ① の `npx vercel deploy --prod` で配置する。

### ⑤ 切り替える（篠塚）

1. `https://namecard.agri-bridge.co.jp` で次を確かめる: ログイン（Google・2段階認証）、名刺一覧、詳細の画像、1 枚登録（OCR）、まとめて登録、CSV 出力、管理画面
2. 社内に新しい URL を知らせる（ホーム画面に追加している人は追加し直す）
3. ③ の後半（Site URL の変更と古い URL の削除）を行う

### ⑥ 古い方を片付ける（滝川さん）

切り替えから数日おいて、問題が無ければ:

1. 滝川さんの Vercel のプロジェクトを削除する（古い URL は開けなくなる）
2. そこで使っていた `ANTHROPIC_API_KEY` を、滝川さんの Anthropic Console で無効にする

### ⑦ 他に個人の持ち物が無いか確かめる（篠塚）

Vercel と同じく、次も滝川さん個人のアカウントに無いかを確かめ、個人のものなら会社へ移す。

| もの | 確かめ方 | 個人のものだったとき |
|------|------|------|
| Supabase のプロジェクト | Supabase のダッシュボードで、プロジェクトがどの Organization にあるか | Project Settings → General → Transfer project で会社の Organization へ（URL・キーは変わらない） |
| Google ログインの OAuth クライアント | Google Cloud Console で、どのプロジェクト・どのアカウントで作ったか | 会社の Google Workspace 配下のプロジェクトで作り直し、Supabase の Google の設定を差し替える |

## 4. 記録

| 日付 | 作業 | 作業者 |
|------|------|------|
| 2026-12-02 | 2 章の作業 | Claude（篠塚の依頼） |

# 貢獻指南

專案：海大 3D 校園導覽重構，以 OpenSpec 管理（`openspec/ROADMAP.md`、`openspec/changes/`）。文件與 commit 訊息用繁體中文，程式碼與識別字用英文。

這個 repo 是**公開**的，而 Gate 0 尚未通過。最容易出事的是：提交全景圖、把座標標成 `verified`、自己改 `gate0.json`。先讀「絕對不可以」再開工。

## 絕對不可以

1. **不得提交全景圖。** 不得提交 `pano/`、`web/public/pano/`、`.cache/` 底下的任何東西，也不得提交 `*.webp`、`*.jpg` 全景檔。`.gitignore` 已排除 `pano/`、`web/public/pano/`、`.cache/`，但 `git add -f` 與 `git add .` 搭配新副檔名仍可能漏網，所以請逐檔 `git add <檔案>`，提交前跑 `git diff --cached --stat` 確認。原因：2019 全景圖的著作權與肖像權（G0-1、G0-2）尚未處理，見 `docs/compliance/data-and-assets.md`。
2. **不得自行把座標標為 `verified`**，也不得替別人填 `coord_by`、`coord_checked_by`。
3. **不得修改 `gate0.json`**。Gate 0 項目由負責人取得證據後更新，不由開發者或 agent 代填。
4. **不得部署**，不得操作 Cloudflare、DNS 或任何帳號設定。Pages preview 預設是公開網址，也算部署。
5. 不要把密鑰、token、個人資料寫進程式、文件或 PR。

## 分支與 commit

- 從 `main` 開分支。人工作業用 `feat/<主題>`、`fix/<主題>`、`docs/<主題>`；agent 工作包用 `work/<包名>`。不要直接推 `main`。
- commit 訊息格式：`type(scope): 摘要`，type 用 `feat`、`fix`、`docs`、`test`、`chore`、`refactor`，摘要用繁體中文。範例：`docs(compliance): 新增資料與素材授權盤點`。
- 一個 PR 只做一件事。`package.json`、`openspec/changes/*/tasks.md` 若會被多個 PR 同時修改，請先在 PR 描述寫「建議的 package.json 變更」，由整合者統一處理。

## 開 PR

此環境的 `gh pr create` 與其他 `gh pr`、`gh issue` 子命令會失敗（它們走 GraphQL）。改用 REST：

```sh
git push -u origin <你的分支>
gh api repos/linjinhsien/ntou-3dcampus-guide/pulls \
  -f title='docs(compliance): 摘要' \
  -f head='<你的分支>' \
  -f base=main \
  -F body=@pr-body.md
```

PR 描述請依 `.github/PULL_REQUEST_TEMPLATE.md` 填寫。透過 REST 建立 PR 時範本不會自動帶入，請把範本內容複製到 `pr-body.md` 再填（`pr-body.md` 不要提交）。檢查 CI：

```sh
gh api "repos/linjinhsien/ntou-3dcampus-guide/actions/runs?head_sha=$(git rev-parse HEAD)"
```

## 座標規則

- 座標只能**人工**依全景定位，工具是 `npm run locator`（只綁本機 `127.0.0.1`）。OSM 或 Overpass 自動帶入的是 `candidate`，只是參考，**不是**定位結果。
- 定位者與複核者必須是**不同的人**。`npm run validate:data` 會擋下 `coord_by` 與 `coord_checked_by` 相同，以及 `overpass-candidate` 直接標 `verified`。
- 任何改動 `data/spots.geojson` 座標的 PR，要在 PR 範本勾選「含座標變更」，並寫明定位者與預計的複核者。

## Gate 0 規則

`gate0.json` 的 G0-1 到 G0-8 目前都是 `pending`。項目定義見 `openspec/ROADMAP.md` §3，資料與素材對應見 `docs/compliance/data-and-assets.md`。

- Gate 0 未全過前，含 2019 全景圖或校方文案的版本不得公開，包含預覽網址。
- 你的改動若會影響某個 Gate 0 項目（新增底圖或外部圖磚、新增 OSM 衍生資料、引用舊站文字或圖片、更動署名頁尾），在 PR 範本的「Gate 0 影響」欄寫出編號與原因。
- 需要法律判斷的事（例如 OSM candidate 座標是否構成衍生資料庫），不要自行下結論，標「需人工／法務確認」並寫理由。
- 外部事實（授權條款、平台限制）要查證，不憑印象。每項記錄結論、來源 URL、查核日期、信心等級；查不到就寫「查無」。紀錄放 `docs/fact-check/` 或 `docs/compliance/`。

## TDD 與測試

先寫會失敗的測試（紅），確認它因為正確的原因失敗，再實作到通過（綠）。PR 描述要貼紅與綠的指令輸出摘要。每條規則至少要有一個會失敗的反例。不要為了通過而放寬門檻、刪測試或改測試預期。

## 本機執行

需要 Node.js 22 以上（見 `package.json` 的 `engines`）。

```sh
npm ci                       # 安裝依賴
npm run dev                  # 本機開發伺服器（Vite）
npm run build                # 產生 dist/
npm run preview              # 預覽 dist/，固定 port 4173
npm test                     # 單元測試（node --test tests/*.test.mjs）
node scripts/license-check.mjs          # 第三方授權檢查
node scripts/license-check.mjs --write  # 重新產生 docs/compliance/THIRD_PARTY_LICENSES.md
npm run locator              # 本機座標定位工具
```

依賴有變動時（`package-lock.json` 更新），請重新執行 `node scripts/license-check.mjs --write` 並提交 `docs/compliance/THIRD_PARTY_LICENSES.md`，否則 `npm test` 會失敗。

## 提交前檢查清單（對應 CI：`.github/workflows/ci.yml`）

以下全部要通過：

```sh
npm test
npm run validate:data
npm run validate:buildings
npm run validate:panoramas
npm run openspec:validate
node scripts/license-check.mjs
```

CI 另外會跑 `npm run test:apache`（HTTPS Apache E2E）、Lighthouse CI、`npm run deploy:gen` 與 `npm run scan:mixed`，以及 `npm run build:pages:preview`。

E2E 用 `npm run test:e2e`，固定使用 port 4173，同一台機器同一時間只能跑一個；需要先安裝瀏覽器：`npx playwright install chromium`。沒有特別需要時交給 CI。

提交前再確認：

- [ ] `git diff --cached --stat` 沒有 `pano/`、`.cache/`、`*.webp`、`*.jpg`
- [ ] `gate0.json` 沒有被改
- [ ] 沒有任何座標被標為 `verified`（除非是人工定位且另一人複核的結果）
- [ ] 新增的第三方依賴已通過 `node scripts/license-check.mjs`
- [ ] 新增的外部事實有來源 URL、查核日期、信心等級

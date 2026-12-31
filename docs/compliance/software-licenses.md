# 軟體授權盤點與允許清單

查核日期：2026-12-31。本文件只記錄「套件 `package.json` 宣告了什麼授權」與「它是否進入發布產出」兩項事實，**不是法律意見**；授權條文的適用方式若有疑義，標為「需人工／法務確認」。

- 檢查腳本：`scripts/license-check.mjs`（`node scripts/license-check.mjs`，不在允許清單或缺授權欄位時 exit 1）
- production 清單（由腳本產生）：[`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md)
- 資料與素材（非軟體套件）：[`data-and-assets.md`](data-and-assets.md)

## 1. 怎麼分 production 與 dev

`package.json` 把所有套件都放在 `devDependencies`（靜態站由 Vite 打包），所以 `package-lock.json` 的 `dev` 旗標無法區分。腳本改用事實判斷：

- **production**：`web/src/**` 實際 `import` 的套件，加上它們在 `package-lock.json` 中可達的遞移依賴（`dependencies`、`optionalDependencies`、`peerDependencies`）。這是保守上界，不考慮 tree-shaking 後是否真的進入 bundle。
- **dev**：其餘全部（vite、sharp、ajv、Playwright 及其依賴等）。

授權讀取順序：先讀 `node_modules/<pkg>/package.json` 的 `license`；該套件沒有安裝（例如其他平台的 optional 預編譯檔）時，退回 `package-lock.json` 的 `license`，輸出時以 `source=lock` 標示。兩處都沒有就視為缺授權，失敗。

## 2. 允許清單與理由

| 範圍 | 允許的 SPDX 授權 | 理由 |
|---|---|---|
| production | MIT、BSD-2-Clause、BSD-3-Clause、ISC、Apache-2.0、0BSD、BlueOak-1.0.0 | 這些會隨網站原樣散布給所有訪客。只收寬鬆授權：義務僅為保留版權與授權聲明（Apache-2.0 另有 NOTICE／專利條款）。目前實際依賴只用到其中的 MIT、ISC、BSD-2/3-Clause，及 `(MIT OR Apache-2.0)`。0BSD、BlueOak-1.0.0 目前沒有套件使用，預先列入是因為同為寬鬆授權，可日後再收緊。 |
| dev（另外加上） | MPL-2.0、LGPL-3.0-or-later | 只在建置／測試機器上執行、不進入 `dist/`。見下節。**這兩者若出現在 production 會直接失敗**，必須重新評估。 |
| 不允許 | GPL／AGPL 系列、`SEE LICENSE IN …`、缺授權欄位 | copyleft 範圍與散布義務需要人工判斷，先擋下。 |

SPDX 表達式：`AND` 要求全部允許，`OR` 只需一個允許，不認得的寫法（例如 `WITH`）視為不允許。

目前實際的 dev 授權分佈（`node scripts/license-check.mjs` 輸出）含 MPL-2.0（`lightningcss` 與其平台檔）與 LGPL-3.0-or-later（`@img/sharp-libvips-*`，及授權為 `Apache-2.0 AND LGPL-3.0-or-later[ AND MIT]` 的 `@img/sharp-wasm32`、`@img/sharp-win32-*`）。

## 3. sharp 與 libvips：實際內容與為何不在發布產出中

**讀實際套件內容的結果**（`node_modules`，2026-12-31）：

| 套件 | 版本 | `license` 欄 | 備註 |
|---|---|---|---|
| `sharp` | 0.35.6 | Apache-2.0 | `repository`：<https://github.com/lovell/sharp> |
| `@img/sharp-linux-x64` | 0.35.6 | Apache-2.0 | sharp 的原生綁定 |
| `@img/sharp-libvips-linux-x64`（與 `-linuxmusl-x64`） | 1.3.5 | **LGPL-3.0-or-later** | 描述為「Prebuilt libvips and dependencies」；`repository`：<https://github.com/lovell/sharp-libvips>；內含 `lib/libvips-cpp.so.8.18.8` |
| `@img/sharp-wasm32`、`@img/sharp-win32-*` | 0.35.6 | 複合表達式（含 LGPL-3.0-or-later） | 本機未安裝，授權取自 `package-lock.json` |

- 與 sharp 本身（Apache-2.0）不同：預編譯 libvips 是 **LGPL-3.0-or-later**。
- `@img/sharp-libvips-linux-x64/versions.json` 列出它一併打包的函式庫：vips 8.18.8、webp 1.6.0、png 1.6.59、tiff 4.7.2、aom 3.15.3、heif 1.23.7、glib 2.91.0、cairo、pango、freetype、harfbuzz 等 28 項。這些各有自己的授權，套件本身只標一個 `license` 欄，也沒有附 `LICENSE` 檔（`ls` 只有 `lib`、`package.json`、`README.md`、`versions.json`）。若日後需要散布含 libvips 的產物，各元件授權需人工逐項確認。

**為何不在發布產出中：**

1. 唯一 import sharp 的程式是 `scripts/build-panoramas.mjs`（本機建置全景衍生檔）。`web/src/**` 與 `vite.config.mjs` 沒有任何 `sharp` 或 `libvips` 字樣（`tests/license-check.test.mjs` 會檢查）。
2. 執行 `npm run build` 後，`dist/` 只有下列 12 個檔案，`grep -rli "libvips\|sharp" dist` 沒有任何命中：
   `index.html`、`assets/index-*.css`、`assets/pano-*.css`、`assets/map-*.css`、`assets/index-*.js`、`assets/pano-*.js`、`assets/map-*.js`、`data/LICENSE-ODbL.md`、`data/campus-buildings.geojson`、`data/links.json`、`data/spots.public.geojson`、`pano/index.json`。
3. 全景輸出是 `.webp` 檔（資料，不含 libvips 程式）。即使發布全景，散布的也只有圖檔，沒有函式庫。這一點不改變 libvips 授權的適用判斷，但「函式庫不在 `dist/`」是事實。

信心：高（直接讀套件與 `dist/` 內容）。「LGPL 對建置期輸出的圖片是否有任何義務」屬法律判斷，**需人工／法務確認**；本文件不下結論。

## 4. 其他 dev 依賴備註

- `lightningcss`（MPL-2.0）：Vite 在 `package-lock.json` 的依賴，建置期使用。Vite 本身（MIT）是建置工具；`dist/assets/index-*.js` 內含 `modulepreload` 相關的 Vite 輔助程式碼（已確認字串存在）。腳本不把 `vite` 列為 production，因為 `web/src` 沒有 import 它；若要把 Vite 輔助程式碼也列入，需人工決定。
- `@playwright/test`、`ajv` 系列等僅用於測試與資料驗證。

## 5. 重新檢查

```sh
node scripts/license-check.mjs           # 表格與檢查
node scripts/license-check.mjs --all     # 含 dev 明細
node scripts/license-check.mjs --write   # 更新 THIRD_PARTY_LICENSES.md
npm test                                 # 含 tests/license-check.test.mjs（文件過期會失敗）
```

建議在 `package.json` 新增 `"check:licenses": "node scripts/license-check.mjs"`（本工作包不得改 `package.json`，已寫入 PR 描述）。

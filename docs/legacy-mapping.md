# 舊站入口對應表

依據 [舊站快照說明](../data/source/README.md) 與 [BUG-4](../openspec/ROADMAP.md)，已知入口如下。機器可讀版本為 [legacy-mapping.json](../data/legacy-mapping.json)。

| 舊路徑或參數 | 新目標 | 用途 |
| --- | --- | --- |
| `/` | `/` | 保留首頁，不產生自我轉址 |
| `/index.html` | `/?campus=keelung` | 基隆 |
| `/index2.html` | `/?campus=matsu` | 馬祖北竿 |
| `/index_zh.html` | `/?lang=zh` | 中文全景選單入口 |
| `/index_en.html` | `/?lang=en` | 英文全景選單入口 |
| `/index_style.css` | `/` | 舊 `index.html` 引用的根目錄樣式表 |
| `/web720/*`（含 `Panorama_Figures/*`） | `/` | 舊全景頁的腳本、樣式與全景圖目錄，以 `assetDirs` 設定 |
| `pos=60` | `/?spot=p60` | 修正舊版 index2.html 中文 Npc case 44 |

## 處理順序

1. W5 部署規則將使用 `paths` 處理路徑，須保留原始景點參數。根路徑不重導。舊資源目錄 `assetDirs`（`Build`、`Build2`、`TemplateData`、`web720`）全部 301 到首頁。
2. 前端優先讀取 `spot`。若只有舊參數 `pos`，依 `pos` 對應表修正代碼，其他代碼沿用原值並查詢景點資料。有效景點決定校區，無效代碼顯示提示。
3. 網址以 `history.replaceState` 更新，移除舊參數並保留語言。例：`/?campus=matsu&pos=60` 顯示基隆的 `p60` 景點卡。

執行 `node --test tests/campus.test.mjs` 可檢查校區、語言、景點代碼、站內目標及 BUG-4。外部網站引用的其他深層網址仍待盤點，尚未設定 HTTP 301。

## 舊資源目錄（assetDirs）

來源：舊站 `index.html`、`index_zh.html`、`index_en.html` 的資源引用（`Build/`、`TemplateData/`、`web720/`、`index_style.css`），查核日期 2026-12-31。Cloudflare Pages 的 `_redirects` 不支援查詢字串比對，轉址優先於靜態檔案，因此不能用 `/* /`，只能列出明確前綴。前綴不得與新站的 `assets/`、`data/`、`pano/`、`.well-known/` 重名，`tests/deploy.test.mjs` 以測試確認。Apache 另有未知路徑備援，Pages 沒有，所以 Pages 上隨機的未知舊網址仍會由 `404.html` 以 meta refresh 導回，初始回應為 404。

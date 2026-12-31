# 景點介紹文案撰寫與審閱規範（Content Guide）

本規範適用於 [`data/spots.geojson`](../data/spots.geojson) 中 77 個校園導覽景點的介紹文案（`desc_zh`、`desc_en`、`desc_status`、`desc_sources`），對應 OpenSpec change `add-spot-data-layer`（W1）與 [`openspec/ROADMAP.md`](../openspec/ROADMAP.md) §1.2、§5。

## 1. 基本原則

1. **禁止沿用舊站文案**：舊站 `web720/information.js` 的 `info_zh` / `info_en` 平均僅 4.94 字（且 `p37` 有錯字），僅能作為搜尋別名（`aliases`），**不得**直接填入 `desc_zh` 或 `desc_en`（資料驗證工具會自動阻擋與舊 `info` 相同的文案）。
2. **未核准不發布**：`desc_status` 分為 `missing`、`draft`、`approved` 三態。建置與資料匯出流程（`npm run spots:export`）在 `desc_status !== "approved"` 時，**只輸出景點名稱、不輸出 `desc_zh` 與 `desc_en`**，因此文案可分批撰寫與審閱，不會阻擋地圖與全景功能上線。
3. **事實必附來源**：凡提及建物落成年份、樓層、進駐系所／研究中心、館藏或設施用途等可查證外部事實（F-12），**必須**先依 `ROADMAP.md` §5 查證，不得憑印象或未查證的 AI 生成內容直接核准。

## 2. 字數範圍與語氣

| 欄位 | 語言 | 建議長度 | 語氣與格式規範 |
|---|---|---|---|
| `desc_zh` | 繁體中文（臺灣用語） | **50–150 字**（上限 220 字） | 客觀、清晰、導覽友善的第三人稱敘述；避免空洞形容詞與主觀宣傳語（如「世界第一」）。使用全形標點，英文縮寫與數字前後視需要保留易讀性，不夾帶 HTML 標籤。 |
| `desc_en` | 英文 | **35–110 words**（上限 160 words） | 自然流暢的英文導覽短文，系所與單位英文正式譯名以海大官網（`*.ntou.edu.tw`）雙語頁面為準，不得逐字生硬機翻。 |

## 3. 中英對照與專有名詞一致性

- **系所與行政單位名稱**：以海大官網最新組織名稱為準；若某館舍同時包含多個單位（例如海事大樓、綜合館、延平技術大樓），列出主要進駐學院／系所或代表性設施即可。
- **校區名稱對照**：
  - 祥豐校區：`Hsiang-Feng Campus`（或官網通用拼寫，同一批文案應保持一致）
  - 北寧校區：`Beining Campus`
  - 濱海校區：`Binhai Campus`
  - 馬祖校區：`Matsu Campus`（位於連江縣北竿鄉坂里村 59 號，切勿誤寫為南竿）

## 4. 時效標註規範

- 本導覽搭配的全景影像拍攝於 **2019 年**；若某景點在 2019 年後曾更名、改建或有新館舍調整，文案應以**目前核實的現況**為主，必要時可加註年份說明（例如：「……2019 年全景拍攝時為〇〇，現為〇〇」），避免讀者看全景畫面與文字產生矛盾。
- 易變動的營業或開放資訊（例如書局、餐廳櫃位、郵局營業時間）只描述場所性質與位置，**不寫死特定廠商櫃位或詳細營業時間**，以免短期失效。

## 5. 事實查證與審閱流程（PR Workflow）

1. **撰稿（`draft`）**：
   - 撰稿人於分支更新 `data/spots.geojson` 對應景點的 `desc_zh`、`desc_en`，將 `desc_status` 設為 `"draft"`。
   - 查證每一項引用的事實（優先採用 `*.ntou.edu.tw` 官方網頁或校方書面資料），將來源網址（必須為 `https://`）與查核日期（`YYYY-MM-DD`）填入該景點的 `desc_sources` 陣列，並同步列於 PR 描述中。
2. **自動檢查（CI）**：
   - PR 觸發 `npm run validate:data`（`--draft` 模式），檢查欄位格式、無 `http://` URL、未沿用舊站 `info_zh` / `info_en` 等規則。
3. **人工審閱與核准（`approved`）**：
   - 由**非撰稿人**的審閱人逐筆核對：
     1. `desc_sources` 連結可開啟，且內容確實支撐中英文案中的所有事實敘述；
     2. 中英對照一致、無錯別字、符合字數與時效規範；
     3. Gate 0 的 `G0-3`（舊站文字與校方名稱使用許可）無衝突。
   - 審閱通過後，方可將該景點的 `desc_status` 改為 `"approved"`（注意：`spot.schema.json` 與 `validate-data` 強制要求 `approved` 景點必須同時具備非空 `desc_zh`、`desc_en` 與至少 1 筆 `desc_sources`）。

## 本機圖文審閱

執行 `npm run locator`，在「跳至雙語草稿」選取景點，即可對照地圖、全景或舊站原圖、中英文草稿、實際文案狀態與查核連結（含日期）。切換景點不會寫入資料。定位與文案分別審閱，完成定位複核不代表文案已核准。

原自 [PR #17 基隆稿](https://github.com/linjinhsien/ntou-3dcampus-guide/blob/cf84344/docs/keelung-spot-copy-drafts.md) 與 [馬祖稿](https://github.com/linjinhsien/ntou-3dcampus-guide/blob/cf84344/docs/matsu-spot-copy-drafts.md) 整理的 30 筆雙語草稿（22 基隆 + 8 馬祖）已依本規範修訂（移除內部研究語氣、未確認樓層與宣傳語，補上時效說明）並同步寫入 `data/spots.geojson`（`desc_status: "draft"`，`desc_sources` 皆附 `2026-12-31` 實測 HTTP 200 HTTPS 來源）。定位工具優先讀取 `data/spots.geojson` 的文案欄位與狀態，`tools/locator/drafts.json` 則保留審閱備註（`details`）供人工核對。未標為 `approved` 前，公開建置仍不輸出任何介紹文案。

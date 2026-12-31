# Design

## Context

背景與盤點數據見 `openspec/ROADMAP.md` §1.2（spots.json）、§1.4（座標可得性）。重點：spots.json 沒有座標；Nominatim 校內 0/3；Overpass 43/69 可配到但得到的是建物質心，不是拍攝點；全景沒有 EXIF GPS。因此座標只能人工定位。

## Goals / Non-Goals

**Goals:**
- 一份可驗證、可追溯（誰定位、誰複核、依據什麼）的景點 GeoJSON。
- 文案與座標的「未完成」狀態可以被資料表達，並在建置時擋下。

**Non-Goals:**
- 不做線上編輯後台；編輯透過 Git PR。
- 不自動產生介紹文案（可用 AI 輔助草稿，但必須人工審閱，`desc_status` 才能是 `approved`）。

## Decisions

### D1：目錄與檔案

```
data/
  source/spots.json          # 使用者提供的舊資料快照，唯讀，不手動修改
  source/README.md           # 快照日期、來源、77/76/75 差異與 p08 處置紀錄
  spots.geojson              # 唯一資料來源（人工維護）
  campus-boundaries.geojson  # 4 個校區邊界多邊形（驗證用）
  schema/spot.schema.json    # JSON Schema（draft 2020-12）
scripts/validate-data.*      # 資料驗證指令
```

替代方案：直接修改 spots.json 加欄位。不採用，因為舊快照應保留原貌以便追溯，且 GeoJSON 可直接被地圖讀取與在 geojson.io 檢視。

### D2：Feature properties

| 欄位 | 型別 | 說明 |
|---|---|---|
| `pos` | string | 穩定 ID，沿用舊站 |
| `campus` | enum | `xiangfeng` / `beining` / `binhai` / `matsu` |
| `name_zh`、`name_en` | string | 來自 spots.json，人工校對錯字 |
| `aliases` | string[] | 舊 info_zh/info_en、OSM 名稱、常用簡稱；只供搜尋 |
| `desc_zh`、`desc_en` | string \| null | 新撰寫文案 |
| `desc_status` | enum | `missing` / `draft` / `approved` |
| `pano.source_url` | string | 舊站全景原圖 URL（https） |
| `pano.id` | string | 檔名識別，供 change 3 產生 WebP 路徑 |
| `coord_status` | enum | `missing` / `candidate` / `placed` / `verified` |
| `coord_source` | enum | `manual-imagery` / `manual-survey` / `overpass-candidate` |
| `coord_by`、`coord_checked_by` | string | 定位者、複核者代號 |
| `coord_note` | string | 依據（例如「正門右側路燈旁」） |
| `desc_sources` | `{url, checked_on}[]` | 文案事實的來源與查核日期（查證規則見 ROADMAP §5） |
| `legacy.npc_tlabel` | number \| null | 舊 Npc 編號，p68、g01 為 null |

`geometry` 在定位完成前可為 `null`（RFC 7946 允許），驗證時對 `null` 回報為「未定位」。發布建置要求全部為 Point。

### D3：人工定位流程（約 5-6 小時）

1. 產生候選：以 Overpass 查 relation/5473923 範圍內具名物件，以 `name_zh` 與別名比對，結果寫為 `coord_status=candidate`、`coord_source=overpass-candidate`。預期 43/69 有候選，34/77 沒有。
2. 人工定位：定位者開啟全景（看得到周圍建物、路口）與衛星影像/校園平面圖，把點移到拍攝位置，改為 `placed`、填 `coord_by` 與 `coord_note`。
3. 複核：另一人抽看全景與點位，確認後改 `verified`、填 `coord_checked_by`。不一致時退回 `placed` 並在 PR 留言。
4. 每校區一個 PR，PR 附 geojson.io 截圖或連結，便於審閱。

底圖來源：衛星影像僅能用於「看」，不得把影像本身或依影像描繪的幾何複製進資料，除非該影像條款允許（G0-7）。點座標是人工判斷的結果，記錄依據即可。

執行 `npm run locator`，在本機 127.0.0.1 開啟定位工具。逐校區比對全景與候選點，點圖填寫代號和依據後儲存，再由另一人確認原座標。工具沿用 `runReview` 與 `validateProjectSpots`，寫入前將原檔備份到 `.cache/`。

### D4：校區邊界

以 OSM relation/5473923 及校方平面圖畫出祥豐、北寧、濱海三個多邊形，馬祖以北竿坂里村校址為中心畫出校區多邊形。邊界只用於驗證，不顯示在地圖上，因此精度要求為「誤差 < 30 公尺」，驗證時加 30 公尺緩衝。

### D5：驗證工具

JSON Schema 驗欄位型別與列舉值；另寫一支程式驗跨筆規則（ID 唯一、與 source 一一對應、筆數 26/31/12/8、點在多邊形內、無 http、desc 不等於舊 info、定位者 ≠ 複核者）。兩種模式：`--draft`（允許 `missing`/`draft`，只報告進度）與 `--release`（全部必須 `verified`）。CI 對 PR 跑 `--draft` 並印出進度表；發布建置跑 `--release`。

## Risks / Trade-offs

- [文案撰寫人力不確定，可能拖延上線] → 名稱即可上線；`desc_status` 未核准時只顯示名稱，不阻擋 W2-W4。
- [人工定位主觀誤差] → 記錄 `coord_note`、雙人複核；誤差容忍 10 公尺以內（全景熱點 yaw 計算對此敏感，見 change 3）。
- [spots.json 可能含舊站錯字，例如 p37] → 匯入時建立勘誤表 `data/source/errata.md`，名稱修正只改 `spots.geojson`，不改快照。

## Migration Plan

無既有資料要遷移；spots.json 由使用者在 W1 開始時提供並提交。

## Open Questions

- 文案撰稿人與審閱人由誰擔任（不影響 schema 與流程，只影響時程）。

# 修補檔與套用工具

多個工作同時要補 `data/campus-buildings.geojson`（樓層、名稱）與 `data/spots.geojson`（候選座標）。為避免互相衝突與未經檢查的資料進入主檔，**不直接改這兩個檔案**：各自產出修補檔，由 `scripts/apply-patches.mjs` 統一檢查並合併。工具是品質閘門，不信任修補檔的產出者。

## 用法

```
node scripts/apply-patches.mjs [--root <dir>] [--dry-run] [--strict]
```

| 選項 | 效果 |
|---|---|
| （無） | 讀 `<root>/data/patches/**.json`，套用合規條目，寫回兩個 geojson。有任何拒絕條目則以非零狀態結束，但合規條目仍已套用。 |
| `--dry-run` | 不寫檔，只印逐項決策（套用／略過／拒絕與原因）與摘要。 |
| `--strict` | 有任何拒絕條目就完全不寫檔。 |
| `--root <dir>` | 資料根目錄，預設為 repo 根目錄（測試用暫存目錄）。 |

建議的 npm script（由協調者加入 `package.json`）：`"patches:apply": "node scripts/apply-patches.mjs"`。

套用後會呼叫既有驗證（`validateProjectSpots`、`validateBuildings`），失敗則不寫入任何檔案並以非零結束。摘要包含套用／略過／拒絕計數、各校區樓層覆蓋率、未解決清單（low 或無可套用內容）、仍無座標的景點。

## 檔案位置與格式

- 建物：`data/patches/buildings/<group>.json`
- 景點：`data/patches/spots/<group>.json`
- 放在這兩個目錄以外的 `.json` 一律拒絕。

兩者皆為 `{ "group", "generated_on", "entries": [...] }`。

建物條目欄位：`osm_id`、`name_zh`、`name_en`、`name_evidence[]`、`levels`、`levels_source`、`levels_checked_on`、`levels_source_url`、`evidence[]`、`confidence`、`note`。
景點條目欄位：`pos`、`coordinates`（`[lng, lat]`）、`coord_status`、`coord_source`、`match{type,id,name,method}`、`evidence[]`、`confidence`、`note`。
`evidence` 每筆為 `{ url, quote, checked_on }`。完整語意見 PATCH-FORMAT.md。

## 規則

任何一項違反即拒絕該條目並列出原因。判斷順序為：結構、禁止欄位、low／null 略過、其餘規則。

### 建物

1. `osm_id` 必須存在於 `campus-buildings.geojson`。
2. 同一 `osm_id` 在多個修補檔（含同檔重複）對 `levels`、`name_zh`、`name_en` 提出不同的非空值，即衝突，所有相關條目都被拒絕並列出。值相同則只套用第一筆，其餘略過。`confidence: low` 的條目不參與衝突判斷。
3. `levels` 為 `null` 或 1~15 的整數。
4. 有 `levels` 時：`levels_source === "official"`；`levels_source_url` 為 https，主機為 `ntou.edu.tw`、其子網域或 `.gov.tw` 之下（`evilntou.edu.tw`、`ntou.edu.tw.evil.com` 不算）；`levels_checked_on` 為有效的 `YYYY-MM-DD`；`evidence` 至少 1 筆，每筆 `url`（https）、`quote`、`checked_on` 完整，`quote` 不超過 30 字；`confidence` 為 `high` 或 `medium`。
5. `confidence: low` 一律略過，列入「未解決」。
6. 不得覆蓋已有 `levels`：值相同則略過，值不同為衝突而拒絕。
7. 命名只限目前 `name_zh` 為 `null` 的建物，且需有 `name_evidence`（格式同 evidence）。已有名稱者，修補值不同就拒絕，相同則略過。
8. 一筆條目的任何部分違規，整筆拒絕，不做部分套用。

套用時只改 `levels`、`levels_source`、`levels_checked_on`、`levels_source_url`，以及（符合條件時）`name_zh`、`name_en`；下限修補改 5 個 `levels_min*` 欄位（見下）。

### 下限修補（`levels_min`）

條目含 `levels_min` 即視為下限修補：只表示「地上至少 N 層」，不是已查證樓層。資料欄位與渲染規則見 LEVELS-MIN-FORMAT。條目格式：

```json
{
  "osm_id": "way/367832849",
  "levels": null,
  "levels_min": 6,
  "levels_min_basis": "電機系官方分機表最高房號 EE2-632 → 地上至少 6 層",
  "levels_min_source": "official",
  "levels_min_source_url": "https://ee.ntou.edu.tw/…",
  "levels_min_checked_on": "2026-12-31",
  "evidence": [ { "url": "https://…", "quote": "原文", "checked_on": "2026-12-31" } ],
  "confidence": "medium",
  "note": "…"
}
```

1. `levels` 必須為 `null`（與 `levels_min` 並存即拒絕）。`levels_min` 為 1~15 的整數。
2. `levels_min_basis` 非空；`levels_min_checked_on` 為有效日期；`confidence` 為 `high` 或 `medium`。
3. `levels_min_source: "official"`：`levels_min_source_url` 為 https 且網域屬 `ntou.edu.tw`（含子網域）或 `.gov.tw`；`evidence` 至少 1 筆，規則同建物規則 4。
4. `levels_min_source: "survey"`：`levels_min_source_url` 必須為 `null`；必須有非空 `provided_by` 與有效日期 `provided_on`；`confidence` 最高 `medium`；`evidence` 可省略或為空，若有則逐筆檢查。`provided_by`、`provided_on` 只留在修補檔，不寫入主檔。
5. `confidence: low` 略過，列入未解決。
6. 目標已有 `levels`：拒絕。目標已有 `levels_min`：值相同則略過（冪等），值不同為衝突，拒絕並列出，不自動覆蓋（是否取較大者由人決定）。多個修補檔對同一棟提出不同 `levels_min` 也視為衝突，全部拒絕。
7. 一般 `levels` 修補遇到已有 `levels_min` 的建物：`levels` 不小於下限則套用，並把 5 個 `levels_min*` 欄位清為 `null`（確切樓層取代下限，欄位保留、順序不變）；小於下限則視為衝突而拒絕。

套用時寫入 5 個欄位：`levels_min`、`levels_min_basis`、`levels_min_source`、`levels_min_source_url`、`levels_min_checked_on`。欄位順序固定：新欄位插在 `levels_source_url` 之後、`osm_levels_hint` 之前（目標沒有 `osm_levels_hint` 時附加在最後）；已存在的欄位原地更新。摘要多一行「下限套用 N 筆」。

`validate-buildings` 對主檔的規則：`levels_min` 只在 `levels` 為 null 時允許；沒有 `levels_min` 時其他 `levels_min_*` 只能是 null 或不存在；出現未定義的 `levels_min_*` 欄位即失敗；`kind` 只能是 `building` 或 `pier`。`--release` 仍要求每棟（`kind: "pier"` 除外）有 `levels`，所以只有下限的建物不會通過發布驗證。`--draft` 另輸出一行「已查證 N、下限 M、無資料 K」，碼頭單獨列出且不計入分母。

### 景點

1. `pos` 必須存在，且目前 `geometry` 為 `null`。已有相同座標則略過（冪等），否則拒絕。
2. `coordinates` 為 `[lng, lat]` 兩個數字，各至少 6 位小數（JSON 數字的最短表示，`121.78` 只算 2 位）。
3. 座標必須落在該景點所屬校區邊界（`campus-boundaries.geojson`）內或 30 m 緩衝內。南竿座標套到北竿的「馬祖」邊界會被拒。
4. `coord_status === "candidate"`、`coord_source === "overpass-candidate"`。
5. 出現 `coord_by`、`coord_checked_by`（即使值為 null），或 `coord_status` 為 `placed`／`verified`，一律拒絕。這項檢查先於 low／null 略過，所以不能靠把條目標成 low 繞過。
6. `match`（`type`、`id`、`name`、`method`）與 `evidence` 完整。
7. `confidence: low` 或 `coordinates: null` 略過，景點維持無座標，列入摘要。

套用時寫入 `geometry`（Point）、`coord_status: "candidate"`、`coord_source: "overpass-candidate"`，並把 `coord_note` 寫成包含 `match` 與第一筆依據的說明。`coord_by`、`coord_checked_by` 不動。

## 格式保持與冪等

工具先由原檔推得縮排、換行（LF／CRLF）與結尾換行，寫回時沿用。若原檔無法被這個設定逐位元組重現（例如陣列被壓成單行），工具拒絕寫入，避免產生整檔 diff。欄位順序沿用物件原有順序，只改被修補的值。連續執行兩次，第二次沒有任何變更，也不寫檔。

## 如何新增修補檔

1. 在 `data/patches/buildings/` 或 `data/patches/spots/` 新增 `<group>.json`。
2. 用 `node scripts/apply-patches.mjs --dry-run` 看每一筆的決策與原因，修到沒有拒絕。
3. 查不到的條目也要留一筆：`levels: null`（或 `coordinates: null`）、`confidence: "low"`、`note` 寫查過的來源，方便人接手。
4. 由協調者以 `--strict` 套用並提交資料檔變更。

## 為什麼這樣設計

- 修補檔與主檔分離：多人平行作業時不會在大型 geojson 上產生合併衝突。
- 單一閘門：規則寫在一處，由測試保證，不依賴各產出者自律。
- 預設「部分套用、非零結束」是為了讓合規資料不被個別違規卡住；`--strict` 提供全有或全無。
- 座標只能是 `candidate`：最終位置要由人用全景確認、另一人複核，工具不能替人完成這一步。
- 驗證在寫檔前進行，失敗時磁碟上的檔案從未被改動，因此不需要事後還原。

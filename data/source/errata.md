# 舊站景點名稱與文字勘誤表（Errata）

本表紀錄舊站原始快照（[`data/source/spots.json`](spots.json)）中已確認的錯字與格式瑕疵，以及轉換至 [`data/spots.geojson`](../spots.geojson) 時所採用的修正值。為確保快照可追溯性，`spots.json` 保留舊站原文字不變，修正僅套用於 `spots.geojson`。

| `pos` | 校區 | 來源欄位 | 舊站原文（`spots.json`） | 問題說明 | 新站修正處置（`spots.geojson`） |
|---|---|---|---|---|---|
| `p37` | 北寧（`beining`） | `info_zh` | `學生運動中心` | 舊站 `web720/information.js` 將「學生活動中心」誤植為「學生**運**動中心」（選單 `name_zh` 為正確的 `學生活動中心`，英文亦為 `Student Activity Center`）。 | `name_zh` 維持 `學生活動中心`；**不將錯誤的 `學生運動中心` 放入 `aliases` 或文案**，避免誤導搜尋（與北寧校區 `p31` 游泳運動中心、`p36` 體育館混淆）。 |
| `p16` | 北寧（`beining`） | `name_en`、`info_en` | `General Purpose Building2` | `Building` 與數字 `2` 之間缺少半形空白（對照 `p09` 為 `General Purpose Building 1`、`p58` 為 `General Purpose Building 3`）。 | `name_en` 修正為 `General Purpose Building 2`；舊字串 `General Purpose Building2` 保留於 `aliases` 供相容搜尋。 |
| `p65` | 北寧（`beining`） | `name_en`、`info_en` | `Marine Science Square(海事廣場)` | 英文名稱尾端夾帶中文括號註記 `(海事廣場)`，在純英文介面呈現不一致。 | `name_en` 修正為 `Marine Science Square`；舊字串 `Marine Science Square(海事廣場)` 保留於 `aliases`。 |
| `g02` | 祥豐（`xiangfeng`） | `name_en`、`info_en` | `CrossRoads` | 單字中間誤用大寫 `R`（標準拼寫為 `Crossroads`）。 | `name_en` 修正為 `Crossroads`；舊字串 `CrossRoads` 保留於 `aliases`。 |

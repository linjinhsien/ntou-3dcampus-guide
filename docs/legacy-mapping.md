# 舊站入口對應表

依據 [舊站快照說明](../data/source/README.md) 與 [BUG-4](../openspec/ROADMAP.md)，已知入口如下。機器可讀版本為 [legacy-mapping.json](../data/legacy-mapping.json)。

| 舊路徑或參數 | 新目標 | 用途 |
| --- | --- | --- |
| `/` | `/` | 保留首頁，不產生自我轉址 |
| `/index.html` | `/?campus=keelung` | 基隆 |
| `/index2.html` | `/?campus=matsu` | 馬祖北竿 |
| `/index_zh.html` | `/?lang=zh` | 中文全景選單入口 |
| `/index_en.html` | `/?lang=en` | 英文全景選單入口 |
| `pos=60` | `/?spot=p60` | 修正舊版 index2.html 中文 Npc case 44 |

## 處理順序

1. W5 部署規則將使用 `paths` 處理路徑，須保留原始景點參數。根路徑不重導。舊 Unity 資源與未知路徑由 W5 另行處理。
2. 前端優先讀取 `spot`。若只有舊參數 `pos`，依 `pos` 對應表修正代碼，其他代碼沿用原值並查詢景點資料。有效景點決定校區，無效代碼顯示提示。
3. 網址以 `history.replaceState` 更新，移除舊參數並保留語言。例：`/?campus=matsu&pos=60` 顯示基隆的 `p60` 景點卡。

執行 `node --test tests/campus.test.mjs` 可檢查校區、語言、景點代碼、站內目標及 BUG-4。外部網站引用的其他深層網址仍待盤點，尚未設定 HTTP 301。

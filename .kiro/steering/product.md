---
inclusion: always
---

# 產品

國立臺灣海洋大學（NTOU）3D 校園導覽重構，取代 2020 年 Unity WebGL 舊站（https://3dcampusguide.ntou.edu.tw/）。純靜態網站：3D 建物地圖、77 個景點、搜尋、中英雙語、全景、基隆／馬祖校區切換。

## 範圍與分期

規格以 OpenSpec 管理，背景、Gate 0、W0–W5 分期與查證規則以 `openspec/ROADMAP.md` 為準。

| 分期 | Change | 內容 |
|---|---|---|
| W1 | `add-spot-data-layer` | 77 景點 GeoJSON、人工定位、文案流程、資料驗證 |
| W2 | `add-map-landing-view` | `campus-buildings.geojson`、3D 建物地圖、搜尋、效能預算 |
| W3 | `add-panorama-viewer` | WebP 全景、`links.json` + northOffset、授權閘門 |
| W4 | `add-matsu-campus-switch` | 馬祖北竿校區、同站切換 |
| W5 | `add-deploy-and-legacy-redirect` | Cloudflare Pages／校內主機、舊站 301 |

## 硬性約束

- 景點唯一穩定 ID 是 `pos`（77 筆：祥豐 26、北寧 31、濱海 12、馬祖 8）。
- 馬祖校區在連江縣**北竿**鄉（約 26.21554, 119.97453），不是南竿。
- 舊站 `info_zh`／`info_en` 不得當介紹文案，只能當名稱或搜尋別名；文案一律重寫並經審閱（`docs/content-guide.md`）。
- 不遷移、不反組譯 Unity 場景。
- OSM 建物不可直接拉伸；校內 3D 建物用獨立的 `data/campus-buildings.geojson`（ODbL），與校方資料分離。
- 輸出必須是純靜態檔案，所有子資源用 https，不得有混合內容。

## Gate 0 與發布

- `gate0.json` 的 G0-1～G0-8 都是 `pending`。不得修改 `gate0.json`，由負責人取得證據後更新。
- Gate 0 未通過前，含 2019 全景圖或校方文案的版本不得公開，包含 preview URL。
- 不得部署，不得操作 Cloudflare、DNS 或帳號設定。推送到有 PR 的分支會觸發 Cloudflare Pages preview（公開網址），推送前要先徵得使用者同意。
- 使用者標「DO NOT MERGE」的 PR 不得合併。

## 外部事實

樓層、建物名稱、景點介紹、校區資訊、函式庫與託管商行為都不得憑印象寫入（ROADMAP §5）：

- 每項事實記錄結論、來源 URL、查核日期、信心等級（高／中／低），存放在 `docs/fact-check/`。
- 校內事實優先採用 `ntou.edu.tw` 官方頁面或校方書面回覆；第三方網站只能輔助。
- 信心「低」的事實不得作為驗收依據。
- 使用者在對話中貼的說法若沒有來源網址，要先查證；查不到就寫「查無」或維持 `null`，不得直接寫入資料。
- 需要法律判斷的事（例如 OSM 衍生資料庫）標「需人工／法務確認」，不自行下結論。

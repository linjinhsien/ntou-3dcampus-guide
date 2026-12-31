# ntou-3dcampus-guide

國立臺灣海洋大學 3D 校園導覽重構，取代 2020 年 Unity WebGL 舊站（https://3dcampusguide.ntou.edu.tw/）。

目前處於 **W1 資料層實作中**（工具與驗證已完成，77 點人工定位與文案待進行），尚未部署。規格以 [OpenSpec](https://github.com/Fission-AI/OpenSpec)（schema: spec-driven）管理。

- 背景、盤點、Gate 0、W0-W5 分期、外部事實查證規則：[`openspec/ROADMAP.md`](openspec/ROADMAP.md)
- 變更提案：`openspec/changes/`

| 分期 | Change | 內容 |
|---|---|---|
| W1 | `add-spot-data-layer` | 77 景點 GeoJSON、人工定位、文案重寫流程、資料驗證 |
| W2 | `add-map-landing-view` | campus-buildings.geojson、3D 建物地圖、標記、搜尋、效能預算 |
| W3 | `add-panorama-viewer` | WebP 三級全景、links.json + northOffset、授權閘門 |
| W4 | `add-matsu-campus-switch` | 北竿馬祖 2D 視圖、同站切換、舊 index2.html 對應 |
| W5 | `add-deploy-and-legacy-redirect` | Cloudflare Pages / 校內主機退場、舊站 301、混合內容修正 |

驗證規格：

```bash
npx @fission-ai/openspec@2.5.0 validate --all --strict
```

## W1 資料層：本地執行

需求：Node.js 22。

```bash
npm ci                          # 安裝依賴（ajv）
npm test                        # 單元測試（schema、跨筆規則、邊界、文案輸出）
npm run validate:data           # --draft：驗證並印出各校區座標／文案進度表
npm run validate:data:release   # --release：要求 77/77 verified，未完成時必定失敗
npm run spots:init              # 由 data/source/spots.json 重建 data/spots.geojson 骨架（會覆寫）
npm run spots:overpass          # 以 OSM 資料為 Keelung 校區產生 candidate 座標
npm run spots:export            # 輸出 dist/data/spots.public.geojson（僅含 approved 文案）
```

- 舊站快照與差異說明：[`data/source/README.md`](data/source/README.md)、[`data/source/errata.md`](data/source/errata.md)
- Schema：[`data/schema/spot.schema.json`](data/schema/spot.schema.json)；校區邊界：[`data/campus-boundaries.geojson`](data/campus-boundaries.geojson)
- 文案規範：[`docs/content-guide.md`](docs/content-guide.md)；事實查證：[`docs/fact-check/`](docs/fact-check/)
- CI（`.github/workflows/ci.yml`）在 PR 上執行 OpenSpec 驗證、`npm test` 與 `validate:data`（--draft）。

### 每校區一個定位 PR

先執行 `npm run --silent spots:review -- list xiangfeng`。其他校區代號為 `beining`、`binhai`、`matsu`。清單依序列出景點代碼、名稱、狀態、經緯度、定位者、複核者、依據與舊站全景網址。清單不會下載全景。

1. 定位者對照全景與校園圖，或到現場確認拍攝位置。OSM 候選點可能是建物中心，須另行判斷。記錄可供另一人辨認的地標及相對位置。
2. 使用下方 `place` 指令，影像判讀用 `manual-imagery`，現場定位用 `manual-survey`。經度在前，緯度在後，兩者至少六位小數。每次定位都會清除原複核者，回到 `placed`。
3. 提交該校區的 `data/spots.geojson` 變更，在 PR 附點位截圖或連結。另一人取得同一分支後獨立核對全景與點位，確認後以自己的代號執行 `verify`，並提交結果。若有疑義，在 PR 留言並保持 `placed`。代號由操作人填寫，須透過 PR 確認身分。
4. 執行 `npm run validate:data` 核對進度。每次寫入前都會驗證整份資料。校區錯誤、座標越界、複核值與目前座標不符或同一代號自審時，原檔保持不變。

以下為參數格式，請將尖括號與內容換成實際資料。

```text
npm run spots:review -- place <校區> <pos> <經度> <緯度> <定位者> <來源> "<定位依據>"
npm run spots:review -- verify <校區> <pos> <經度> <緯度> <複核者>
```

## W2 地圖首屏：本地執行

```bash
npm ci
npm run dev                  # 開發伺服器
npm run build                # 預覽建置 -> dist/（含未複核的 candidate 座標，不可公開部署）
npm run build:release        # 發布建置：驗證景點、建物、全景素材、授權與熱點連結
npm run validate:buildings   # campus-buildings.geojson 驗證
npm run test:e2e             # Playwright（首次需 npx playwright install chromium）
```

- 效能紀錄：[`docs/performance.md`](docs/performance.md)；查證：[`docs/fact-check/add-map-landing-view.md`](docs/fact-check/add-map-landing-view.md)

## W4 校區切換預覽

以 `/?campus=matsu` 開啟馬祖北竿 2D 地圖，或在基隆搜尋馬祖景點。切換校區保留語言，分享連結的景點優先於校區。無 WebGL 時，清單只顯示目前校區，搜尋仍涵蓋 77 點。

馬祖 8 點目前缺少拍攝座標，地圖暫以校區範圍定位。可搜尋景點並開啟景點卡，全景入口仍停用。詳見[舊站對應表](docs/legacy-mapping.md)。

## W3 全景：本地執行

```bash
npm run pano:build               # 下載原圖並產生 thumb/2k/4k 到 pano/（不進 Git）
npm run validate:panoramas       # manifest 與 links.json 驗證（--release 加上授權、遮蔽、校準、連通）
PANO_PREVIEW=1 npm run build     # 僅限本機預覽；產出含全景，不可部署或分享
```

一般建置在 `gate0.json` 的 G0-1、G0-2 未通過前不含任何全景圖。

`npm run build:release` 會忽略 `PANO_PREVIEW=1`，執行 `npm run validate:panoramas -- --release`，並要求 G0-1、G0-2 通過。缺少衍生圖或檔案與 manifest 的 SHA-256 不符時，發布建置失敗。

重新執行 `npm run pano:build` 時，原圖內容改變會清除著作權人與授權範圍，並將遮蔽審核退回 `pending`。若只有衍生圖內容改變，保留原圖授權資料，重新審核遮蔽。校準角度 `northOffset` 須為大於等於 0 且小於 360 的有限數值。

## W5 外連重測

執行 `npm run check:links`（需 curl），以 HTTPS GET 檢查 [35 個目標](data/external-links.json)，輸出 `external-links-report.json`。只跟隨 HTTPS 轉址。網頁須回傳 HTML，兩張舊地圖須回傳 JPEG。清單中的 `https_available: null` 表示尚未確認，禁止據此改回 HTTP。

GitHub Actions 的 **External links** 每月 1 日 01:17 UTC 重測，也可手動執行。變更清單或檢查程式的 PR 會試跑同一工作。報告保留 60 天。個別失敗及清單日期超過 180 天會列入摘要並警告，全部失敗時工作失敗。重測不會覆寫人工查核日期，更新前請核對單位名稱與網址。詳見[查核紀錄](docs/fact-check/add-deploy-and-legacy-redirect.md)。

## 定位工具

安裝相依套件後執行 `npm run locator`，在同一台電腦開啟終端機列出的 `http://127.0.0.1:<port>`。按 Ctrl+C 停止。工具只在本機執行，底圖會向 OpenFreeMap 取圖，舊站原圖只在點擊連結後開啟。

1. 選校區和景點，左側可拖曳本機 `pano/derived/<pos>-2k.webp` 全景。缺圖時用舊站原圖比對。橘色 OSM 候選只供參考。
2. 在地圖點選實際拍攝位置，確認綠色落點，填寫定位者代號、方式及依據後儲存。校區外超過 30 公尺會被拒絕。
3. 另一位複核者選取「待複核」景點，比對原座標、定位者與依據後輸入自己的代號確認。需要修正可選「重新定位」。已複核點重新儲存會撤銷複核。
4. 「下一個未完成」在同校區循環尋找未複核景點。每次寫入 `data/spots.geojson` 前，原檔備份至 `.cache/spots-<時間戳>-<UUID>.geojson`。要復原時先停止工具，核對備份後再還原並執行 `npm run validate:data`。

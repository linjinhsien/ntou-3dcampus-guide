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

## W2 地圖首屏：本地執行

```bash
npm ci
npm run dev                  # 開發伺服器
npm run build                # 預覽建置 -> dist/（含未複核的 candidate 座標，不可公開部署）
npm run build:release        # 發布建置：資料與建物需全部查證，否則失敗
npm run validate:buildings   # campus-buildings.geojson 驗證
npm run test:e2e             # Playwright（首次需 npx playwright install chromium）
```

- 效能紀錄：[`docs/performance.md`](docs/performance.md)；查證：[`docs/fact-check/add-map-landing-view.md`](docs/fact-check/add-map-landing-view.md)

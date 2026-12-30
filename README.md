# ntou-3dcampus-guide

國立臺灣海洋大學 3D 校園導覽重構，取代 2020 年 Unity WebGL 舊站（https://3dcampusguide.ntou.edu.tw/）。

目前處於 **spec 階段**，尚未實作、尚未部署。規格以 [OpenSpec](https://github.com/Fission-AI/OpenSpec)（schema: spec-driven）管理。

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

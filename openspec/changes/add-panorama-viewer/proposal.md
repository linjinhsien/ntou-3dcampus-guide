# Proposal

## Why

77 張全景是舊站最有價值的內容，但原圖 6912x3456、每張 4.3-10.1 MB，超過部分行動裝置的 WebGL 4096 貼圖上限，且沒有 GPS 與朝向資訊。舊站 map.js 的格網也無法直接變成全景之間的連結（濱海斷 3 孤島、馬祖斷 2 孤島）。另外，這批 2019 年照片的著作權、肖像權與時效尚未確認（背景見 `openspec/ROADMAP.md` §1.3、§1.5、§3）。

分期：W3。對應 Neon 條件 C3（全景降階、重建路網、northOffset 校準）與 C5（Gate 0）。

## What Changes

- 全景素材：77 張原圖轉成 thumb / 2k / 4k 三級 WebP（MVP 不切 tile），總量約 85-95 MB；原圖保留在站外並以 checksum 清單追溯。
- 全景檢視器：從景點卡進入，依裝置能力選 2k 或 4k，可拖曳、縮放、陀螺儀（行動裝置）、全螢幕。
- 熱點互連：依真實步行路網重建 `links.json`，每張全景記錄 `northOffset`，熱點方向由兩點座標的方位角計算，不再手動擺 yaw。
- 授權與標註：每張全景記錄來源、授權、拍攝年份；顯示「2019 年拍攝」時效標註；人臉與車牌依 G0-2 原則遮蔽。
- 發布閘門：G0-1、G0-2 未通過時，建置不得輸出全景圖到公開版本。

## Capabilities

### New Capabilities

- `panorama-assets`：全景圖的衍生規格、大小預算、授權紀錄、遮蔽與發布閘門。
- `panorama-viewer`：全景檢視、裝置適配、熱點互連、朝向校準與時效標註。

### Modified Capabilities

（無）

## Impact

- 新增 `data/links.json`、`data/panorama-manifest.json`、`scripts/build-panoramas.*`、全景頁面。
- 新增外部依賴：Photo Sphere Viewer v5（核心 + VirtualTourPlugin + MarkersPlugin）。
- 儲存：衍生圖約 85-95 MB（單檔遠低於 Cloudflare Pages 25 MiB 上限，F-01）；原圖約 77 × 4.3-10.1 MB 不進 Git。
- 人力：northOffset 校準與 links 建立估約 1-2 人天（77 點）；遮蔽工時依 G0-2 結果而定。
- 依賴 change 1（`verified` 座標）與 Gate 0 的 G0-1、G0-2。

## Acceptance Criteria

- AC1：77/77 張全景都有 thumb、2k、4k 三個 WebP；全部 231 個檔案總量 ≤ 95 MB；4k 單檔 ≤ 1.6 MB、2k ≤ 450 KB、thumb ≤ 30 KB。
- AC2：77/77 張全景在 manifest 中有來源、授權、拍攝年份、原圖 checksum；G0-1 或 G0-2 未通過時，公開建置產出中全景圖數為 0。
- AC3：在 `MAX_TEXTURE_SIZE < 4096` 的裝置上 0 次載入 4k 圖，且全景可正常顯示。
- AC4：`links.json` 中，每個校區（祥豐+北寧+濱海可互通視為基隆一張圖、馬祖一張圖）的連結圖都只有 1 個連通元件；0 條連結指向不存在的 `pos`。
- AC5：抽查 20 條連結（每校區至少 4 條），20/20 的熱點方向與實際目標方向誤差 ≤ 10°。
- AC6：77/77 張全景顯示拍攝年份標註。
- AC7：從景點卡進入全景到 2k 圖可見，在 Lighthouse 行動版節流下 ≤ 3 秒。

## Out of Scope

- 重新拍攝全景、切 tile（multires）、影片全景。
- 全景內的資訊熱點（建物介紹浮標），留待後續。
- 地圖與全景的雙向同步小地圖（可列為後續）。

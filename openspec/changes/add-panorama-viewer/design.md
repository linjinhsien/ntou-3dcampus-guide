# Design

## Context

全景原圖規格、座標與 map.js 孤島問題見 `openspec/ROADMAP.md` §1.3、§1.5；授權閘門見 §3（G0-1、G0-2）。座標來自 change 1（拍攝點、雙人複核）。

## Goals / Non-Goals

**Goals:**
- 行動裝置也能穩定顯示全景，且總量可控（≤ 95 MB）。
- 熱點方向可由資料計算並驗證，不靠逐點手調。

**Non-Goals:**
- 不做 multires tile（MVP 以 4k 為上限；日後要 8k 以上再做）。
- 不從舊站 A-Frame 程式碼遷移熱點位置（舊格網不可直接轉換）。

## Decisions

### D1：檢視器用 Photo Sphere Viewer v5

使用核心 + VirtualTourPlugin（`positionMode: 'gps'`，節點以 `[lng, lat]` 定位，官方文件已確認，F-04）+ MarkersPlugin（時效標註與署名可用 overlay 實作）。

替代方案：
- Marzipano：已封存（F-06 待查證後在此附來源）。
- Pannellum：可用，但 GPS 模式連結需自行計算，維護活躍度較低。
- 沿用 A-Frame 0.8.2：版本過舊，且引入完整 3D 框架對單純全景過重。

### D2：northOffset 與熱點方向

- `links.json` 結構：
  ```json
  {
    "nodes": { "p01": { "northOffset": 132.5, "calibration": "以行政大樓正門為參考，方位角查自地圖", "calibrated_by": "A", "checked_by": "B" } },
    "edges": [ ["p01", "p02"], ["p02", "p03"] ]
  }
  ```
  `edges` 為無向邊；建置時展開為雙向連結。
- 定義與角度慣例：`northOffset` 為全景水平中心（`yaw = 0°`）所朝向的真北地理方位角（範圍 `[0°, 360°)`，由真北順時針起算，與 XMP `GPano:PoseHeadingDegrees` 同義）；全景水平角 `yaw` 以影像水平中心為 `0°`、向右（順時針）為正。
- 熱點方位：`yaw = ((bearing(from, to) - northOffset) % 360 + 360) % 360`（或正規化至 `(-180°, 180°]`），其中 `bearing` 由兩點 `verified` 座標計算（真北 `0°`，順時針）。例如全景中心朝西（`northOffset = 270°`）時，正北目標（`bearing = 0°`）的熱點落在 `yaw = 90°`（影像中心右側 90°）。
- 在 PSV 中，northOffset 要對應到 `panoData.poseHeading` 或 `sphereCorrection.pan`，確切語意待 F-05 查證；兩者擇一，不影響 `links.json` 格式。
- 校準方法：在全景中找一個已知座標的地標（建物角、校門），以地圖量出該地標相對拍攝點的地理方位角 `landmarkBearing`（真北 `0°`，順時針），再讀出其在全景中的水平角 `landmarkYaw`（中心 `0°`、向右為正），以 `northOffset = ((landmarkBearing - landmarkYaw) % 360 + 360) % 360` 計算。每張記錄參考地標。
- 誤差來源：座標誤差 10 公尺、目標距離 30 公尺時，方向誤差約 18°。因此 AC5 的 ≤ 10° 只對距離 ≥ 60 公尺的連結自動成立；近距離連結允許在 `edges` 加 `yawOverride`，並需記錄理由。

### D3：連結圖建立

- 以實際步行路網（地圖上的道路與步道，人工判斷）連接相鄰景點，不使用 map.js 格網。
- 驗證：無向圖連通元件數（基隆 1、馬祖 1）、目標存在、無自環、無重複邊。
- 基隆三校區之間至少各有一條跨校區邊（例如校門到校門），使基隆為單一元件。

### D4：衍生圖產生

- 工具：libvips（或 sharp，以 libvips 為基礎），`resize` 到寬 4096/2048/512，WebP 品質起始 80，若超出單檔預算則逐步降至 70；thumb 品質 60。
- 產生後寫入 `data/panorama-manifest.json`：檔案大小、尺寸、SHA-256、原圖 SHA-256。
- 原圖不進 Git（77 張約 0.3-0.8 GB），存放於校方指定的儲存位置；manifest 的 checksum 用於確認衍生圖來源。衍生圖（約 90 MB）放在 repo 的 `public/pano/`。替代方案：Git LFS 或 R2。若 repo 大小成為問題再改 R2，網址設定集中一處，不影響 spec。
- WebP 支援度：目前主流瀏覽器皆支援，不另提供 JPEG。

### D5：發布閘門

建置讀取 `gate0.json`（記錄 G0-1~G0-8 狀態）。公開建置若 G0-1 或 G0-2 非 `passed`，不複製 `public/pano/` 到產出，前端讀到旗標後顯示「全景整理中」。

### D6：實作調整（2026-12-30）

- 熱點以 MarkersPlugin 放置，yaw 由 `web/src/bearing.js` 計算，不使用 VirtualTourPlugin（取代 D1、D2 中對它的描述）。原因：yaw 需扣除 northOffset，並支援 `yawOverride`；取得 F-05 結論後不需設定任何 PSV 朝向參數。
- 素材驗證在 draft 模式不要求著作權人、授權範圍與遮蔽狀態；release 模式要求。
- 衍生圖在 G0 通過前只存在本機 `pano/`（不進 Git，repo 為公開），因此 D4 的「衍生圖放在 repo」延後。本機預覽用 `PANO_PREVIEW=1 npm run build`。

## Risks / Trade-offs

- [G0-1 授權不通過] → 地圖與資料（W1-W2）仍可上線；全景延後或改用重新拍攝（另提案）。
- [近距離連結方向誤差大] → `yawOverride` 並在驗收時單獨列出。
- [4k 在中階手機記憶體不足] → 偵測失敗時退回 2k，並記錄錯誤事件（不收集個資）。
- [衍生圖讓 repo 變大] → 約 90 MB 可接受；超過再移到 R2。

## Open Questions

- 原圖的長期保存位置（不影響衍生規格與 spec）。

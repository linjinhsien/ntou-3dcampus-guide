# Earth Studio / 3D 格式可行性（任務 B）

狀態：待使用者確認。未部署、未改 repo main。查核日 2026-12-31。

## 一句話結論

Earth Studio **不能**匯出建築 3D 模型／glTF／GeoJSON，只能匯出相機與 Track Points 追蹤資料（JSON／.jsx）與影像；補缺失樓高最對症的是國土測繪中心三維建物 LOD1（申請制），Google Photorealistic 3D Tiles 只能當串流寫實底圖、補不了自有樓層與座標。

## 1. Earth Studio 能匯出什麼

官方文件（3D Camera Export）：可匯出 camera data 與 tracking markers 到後製軟體；After Effects 用 Adobe ExtendScript（.jsx），也可 File > Export > 3D Tracking Data 匯出 .jsx 或 JSON，座標分 Global（ECEF）／Local（使用者定義原點）。Render 時 Advanced Settings 選 3D Tracking Data，zip 含 image sequence、project file、tracking script。Snapshot 出靜圖、Render 出影像序列，另有 360° Spherical 匯出。
來源：https://earth.google.com/studio/docs/advanced-features/3d-camera-export/ 、https://earth.google.com/studio/docs/en_gb/making-animations/rendering/ 、https://www.google.com/earth/studio

不能匯出的：建築 mesh、glTF/GLB、GeoJSON、footprint。Google 權限指引明文禁止用 Earth／Earth Pro／Earth Studio 輸出重建 3D 模型或類似內容（社群引述官方指引原文）。
來源：https://support.google.com/maps/thread/50904046/can-i-use-google-map-satellite-image-to-make-3d-building-or-terrain-model-if-yes-how-to-attribute?hl=en

對本專案仍可用的 Earth Studio 用途（使用者已有駱駝峰／101 經驗，桌面 Chrome）：
- 做海大校園空拍運鏡影片（中心約 25.150,121.777），當導覽站宣傳／開場素材，須保留 Google attribution、非商業推廣用途先確認條款。
- Track Points 標景點位置匯出 JSON，座標可輔助人工定位 30 個缺座標景點（手動點選，非自動萃取建築）。
- 相機 JSON 可轉成 MapLibre flyTo 運鏡參數（pitch/bearing/高度逐幀），做「空拍路線」動畫，不需 3D 模型。

## 2. 替代 3D 資料源比較

| 來源 | 內容 | 授權／成本 | 海大覆蓋 | 整合難度 |
|---|---|---|---|---|
| 國土測繪中心三維建物 LOD1 | 全國建物近似化模型，KMZ／I3S／3D Tiles，融合版／完整版 | 申請制（填申請書或 e 商城），非加值約 NT$4／公頃、加值 NT$8／公頃；LOD3 每個 NT$6,000 起 | 全國含基隆；馬祖需確認 | 中：KMZ 解析 footprint+高度回填 GeoJSON，或直接串 3D Tiles |
| Google Photorealistic 3D Tiles | 寫實 mesh 串流 | Map Tiles API 計費：每月 1,000 root requests 免費，之後 US$6／千次起（root 一次至少 3 小時）；禁預抓／快取／萃取／離線，須 attribution | 城市為主，基隆校區需實測；馬祖大概率無 | 中高：需 CesiumJS 或 3d-tiles-renderer（Three.js），MapLibre 需 custom layer |
| Cesium ion（OSM Buildings＋Google Tiles） | 全球 OSM 白模串流、託管 tiling | Community 免費（個人非商用，10GB/15GB 串流、1,000 Google Tiles/月）；Commercial US$1,788／年 | OSM 同現況，缺高問題不變 | 中：換 CesiumJS 引擎，工程量大 |
| OSM Buildings（現況） | footprint＋少數 levels | ODbL 免費、須標示 | 基隆 56 棟僅 12 棟有 levels；馬祖 0 棟 | 已整合 |
| 基隆市政府開放資料 | 三維地籍建物（配合國家底圖），無公開直接下載的 3D 建物包 | 洽地政處／國網中心三維共構平台（介接國土測繪 3D Tiles） | 基隆 | 高：無現成 API 文件 |

來源：
- 國土測繪中心供應與費用 https://www.nlsc.gov.tw/cp.aspx?n=1549
- 內政部 Q312 三維建物申請 https://www.moi.gov.tw/News_toggle3.aspx?n=8369&sms=9015&_CSN=1641&page=11&PageSize=30
- Google 3D Tiles 官方 https://developers.google.com/maps/documentation/tile/3d-tiles
- Cesium 定價 https://cesium.com/platform/cesium-ion/pricing/
- 基隆三維地籍計畫 https://www.klcg.gov.tw/wSite/public/Attachment/01903/f1645170570513.pdf

## 3. 推薦路線（具體步驟）

主線（補樓高）：申請國土測繪中心基隆市 LOD1 融合版（小範圍線上申請或申請書），拿到 KMZ 後解析每棟 footprint 與高度，與現有 56 棟 GeoJSON 空間對位，回填 40 棟缺樓層（高度÷約3.2m 估樓層須標「估計」）。馬祖先確認覆蓋，無則自建校舍輪廓＋POI。成本估：校區約 50 公頃量級，非加值約 NT$200 量級，重點是申請流程與授權確認（Gate 0）。

選配（寫實底圖）：Google Photorealistic 3D Tiles 以開關式圖層加入（Three.js 3d-tiles-renderer 或 CesiumJS 獨立檢視頁），API key 綁 billing、設配額上限防爆費、attribution 常駐；與白模共存（寫實模式隱藏白模），不取代 GeoJSON 資料層。先實測基隆校區有無寫實 mesh 再決定。

Earth Studio 定位：只做運鏡影片與 Track Points 輔助定位，不當資料源。

## 4. Sakana 品管（fugu，含兩張截圖）

用量：prompt 2,676＋completion 1,470＝4,146 tokens（API 回傳 usage；金額未回傳，餘額約 $8.57 未重查）。原始回應存 sakana-raw.json。

Sakana 意見摘要：
- 結論方向正確，但「只能匯出」「條款禁止重建任何 3D」措辭過滿，應分開寫可取得輸出與重建方式合規性（已依此修正本文）。
- LOD1 先確認兩校區覆蓋、申請資格、授權、對位；KMZ/I3S/3D Tiles 不是直接填高度欄位。計費單位勿把 1,000 次當 1,000 訪客，採購前重核。
- 寫實 Tiles 是視覺底圖，不補自有樓層與座標。
- 截圖：圖1 近俯視、建築灰色平面輪廓幾乎無高度感，橘點與標籤密集干擾；圖2 有道路地形海岸，但無可辨識校舍、景點標記或導覽入口（不能僅憑截圖判定資料缺漏或鏡頭未對準）。
- Top 5：核對兩校區中心與圖層載入（先排除馬祖定位錯誤）→ 補 30/77 景點座標 → 對齊輪廓補 40/56 樓層（估計須標示）→ 傾斜視角＋擠出高度實測白模可辨識 → 標籤避讓與縮放分級、串全景。
- 馬祖：先核鏡頭中心與資料篩選；底圖真缺建物就自建校區範圍、校舍輪廓、主要 POI，完成前至少給清單＋標記＋全景入口，不留空地圖。

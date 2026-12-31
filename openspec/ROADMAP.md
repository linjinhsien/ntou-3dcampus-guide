# 海大 3D 校園導覽重構：背景、約束與分期（W0-W5）

本文件是 5 個 OpenSpec change 共用的背景與約束來源。各 change 的 proposal/design 只引用本文件，不重複敘述。

- 文件狀態：Spec 階段（第一輪），尚未實作、尚未部署。
- 資料來源：Codex 爬蟲盤點（舊站原始碼、spots.json、map_data.js、map.js）、Neon 審查（agy gemini-4-neon-high，裁決「有條件 PASS」）、Kiro 於 2026-12-30 對舊站 index.html / index2.html 的抽查。

## 1. 舊站現況（盤點事實）

### 1.1 技術組成

| 項目 | 基隆（index.html） | 馬祖（index2.html） |
|---|---|---|
| 引擎 | Unity WebGL，`Build/web_keelung_v3_0.json` | Unity WebGL，`Build2/web_mazu_v3.json` |
| data 大小 | 320,456,931 B | 390,421,387 B |
| TOTAL_MEMORY | 512 MiB | 512 MiB |
| 全景 | A-Frame 0.8.2 + jQuery 3.3.1 | 同左 |
| 載入時間 | 約 1-5 分鐘 | 同左或更久 |

- 站台所有檔案 Last-Modified 皆為 2020-03-25。舊站主機為校內 Apache，http 會 301 到 https，並送出 HSTS（max-age=31536000）。
- Unity 版號：Loader 找不到版號。
- 無法盤點的範圍：Unity 場景內的建築模型、NPC 位置、碰撞都封裝在 320MB + 390MB 的 data 中，沒有原專案，無法列出清單。**本專案不遷移、不反組譯 Unity 場景。**

### 1.2 景點資料（spots.json，位於使用者本地，尚未進 repo）

- 77 筆，`pos` 唯一。祥豐 26 / 北寧 31 / 濱海 12 / 馬祖 8（基隆合計 69）。
- `name_zh`、`name_en`、`pano_url`、`info_zh`、`info_en`、`sources` 覆蓋 77/77。
- `npc_tlabel` 覆蓋 75/77，缺 `p68`、`g01`。
- **77 與 76 的差異來源**：
  - `p68` 祥豐網球場：只出現在全景選單，Npc 沒有列出。
  - `g01` 濱海校門：Npc `case 0` 被註解停用，但選單可以進入。
  - Npc 含註解去重為 76，啟用中的是 75。
  - **結論：新站以 77 筆為準**，全部 77 點都有全景，全部都要上地圖。
- `map_data.js`：103 行 `date.set`，扣除 25 行註解後啟用 78 筆；唯一不在選單中的啟用點是 `p08`。馬祖版 32 行，只有 8 筆啟用、24 筆註解。
- `info_zh` / `info_en` 平均只有 4.94 字，`p37` 有錯字。**不能當新站介紹文案**，只能作名稱或搜尋別名。

### 1.3 全景圖

- 原圖 6912x3456（Insta360 ONE，2019 年拍攝），抽查每張 4.3-10.1 MB。
- 沒有 EXIF GPS，也沒有 PoseHeading，無法自動得知拍攝位置與朝向。
- 6912 寬度超過部分行動裝置 WebGL 4096 貼圖上限。

### 1.4 座標可得性

- Nominatim 在校內的命中率 0/3，不使用。
- Overpass（含別名）可配到 43/69 個基隆點，但建物質心不等於拍攝點；34/77 完全配不到。
- 結論：77 點全部人工定位與微調，估計 5-6 小時。

### 1.5 舊站連結圖（map.js）

- 舊站格網無法直接轉成 graph：濱海斷成 3 個孤島，馬祖斷成 2 個孤島。
- 結論：改用真實路網重建 `links.json`，並以每張全景的 `northOffset` 計算熱點 yaw。

### 1.6 OSM 建物品質（基隆校區 relation/5473923）

- 56 棟建築中只有 12 棟（21.4%）有 `building:levels`，0 棟有 `height`。
- 已知錯誤：電機二館標為 20F（錯誤高度）、「綜合2管」錯字、「Amungus」惡搞標籤、海大附中同名建物會干擾比對。
- 結論：不能直接拉伸 OSM。改抽出獨立的 `campus-buildings.geojson`，清錯並補 44 棟樓層（約 1-1.5 人天）；與校方資料分離，以符合 ODbL。

### 1.7 馬祖校區

- 位置：連江縣**北竿鄉**坂里村 59 號，約 (26.21554, 119.97453)。**不是南竿。**
- 建物（2026-12-31 實查更新）：舊盤點曾誤記「OSM 建築 0 棟」。實際透過 OSM API 0.6 查詢 `way/237174204` 範圍內已有 **7 棟** `building=yes` 多邊形（其中 3 棟為 2025-11-08 新增），皆無 OSM 名稱與樓層標籤。現已併入 `data/campus-buildings.geojson`（以 `campus: "matsu"` 區隔）：已查證地上總樓層數者拉伸為 3D 白模，其餘繪製平面輪廓。
- 結論：同站輕量切換，馬祖顯示 3D 建物（未查證樓層者繪平面輪廓）+ 8 點全景，廢棄 390MB 的 Build2。

### 1.8 舊站已知 bug（新站必須不重現）

| ID | 位置 | 問題 | 新站對應 |
|---|---|---|---|
| BUG-1 | index.html `MapFunction(la)` 第 42 行 | `if(la=0)` 是賦值，條件永遠為假，中文模式也只會顯示英文地圖 | change 2：語言切換 |
| BUG-2 | index.html 第 43、45、645 行；index2.html 第 617 行 | 地圖圖片用 `http://www.oga.ntou.edu.tw/...`，在 https 頁面形成混合內容 | change 5：混合內容 |
| BUG-3 | index.html 英文 Npc `case 72` | 英文模式傳入 `lan=zh`，英文使用者看到中文 | change 2：語言一致 |
| BUG-4 | index2.html 中文 | `pos=60` 寫錯，應為 `p60` | change 4：舊站對應表 |
| BUG-5 | index.html 系所連結 | 約 30 個 `window.open("http://...")` 外連 | change 5：外連檢查 |

## 2. 技術路線（Neon 審查：有條件 PASS）

採「路線 2」：放棄兩套 Unity，改用 MapLibre GL（3D 建物）+ Photo Sphere Viewer v5（全景，Marzipano 已封存不選用）+ GeoJSON + WebP 靜態站，首選託管 Cloudflare Pages。

PASS 的五個條件，對應到 change：

| # | 條件 | 對應 change |
|---|---|---|
| C1 | 校內白模清錯、補樓層 | change 2（`campus-buildings`） |
| C2 | 77 點人工定位、文案重寫 | change 1（`spot-data`） |
| C3 | 全景降階 2k/4k，重建路網圖並以 northOffset 校準 | change 3（`panorama-viewer`） |
| C4 | 馬祖更正座標，同站輕量切換 | change 4（`campus-switch`） |
| C5 | 先過 Gate 0 授權與託管合規 | 全部（W0），change 3、change 5 落實 |

## 3. Gate 0：授權與託管合規（W0，必須最先通過）

Gate 0 沒有全部通過前，**任何含 2019 全景圖或校方文案的版本都不得公開部署**，包含 Cloudflare 的 preview URL（Pages preview 預設是公開網址）。開發期間只能使用本地預覽或已設存取控制的環境。

| ID | 項目 | 需取得的證據 | 負責 | 狀態 |
|---|---|---|---|---|
| G0-1 | 2019 全景圖（77 張）著作權歸屬與再利用授權（含改作：轉檔、降階、加熱點） | 校方或拍攝者書面授權，記錄授權範圍 | 待指派 | 未開始 |
| G0-2 | 全景圖中可辨識人臉、車牌的肖像權處理方式（遮蔽或取得同意） | 處理原則文件與遮蔽清單 | 待指派 | 未開始 |
| G0-3 | 舊站文字、校徽、名稱的使用許可 | 校方確認 | 待指派 | 未開始 |
| G0-4 | 校外託管（Cloudflare Pages）是否符合校方資訊安全與網站管理規範 | 計網中心或主管單位回覆 | 待指派 | 未開始 |
| G0-5 | 網域：新站使用 `3dcampusguide.ntou.edu.tw` 或其他子網域，DNS 由誰設定 | DNS 管理者回覆 | 待指派 | 未開始 |
| G0-6 | 舊站主機的轉址權限（Apache 301 設定） | 舊站管理者回覆 | 待指派 | 未開始 |
| G0-7 | 第三方底圖圖磚的使用條款與署名要求 | 條款連結與署名文字 | 待指派 | 未開始 |
| G0-8 | OSM 衍生資料（campus-buildings.geojson）以 ODbL 發布，校方資料分離存放 | 授權聲明草稿 | 待指派 | 未開始 |

退場條件：若 G0-4 不通過，改走校內靜態主機（見 change 5），因此所有產出都必須是純靜態檔案，不依賴託管商專屬功能才能運作。若 G0-1 不通過，全景功能延後，W1-W2（資料與地圖）仍可先行，但不公開部署全景。

## 4. 分期（W0-W5）

| 分期 | 內容 | change | 進入條件 | 完成條件（量化） |
|---|---|---|---|---|
| W0 | Gate 0、spec 審閱、spots.json 進 repo | 全部 spec（本 PR） | 無 | 本 PR 合併；`openspec validate --all --strict` 通過；G0-1~G0-8 皆有負責人 |
| W1 | 景點資料層：schema、77 點人工定位、文案重寫流程 | `add-spot-data-layer` | W0 完成 | 77/77 通過 schema 驗證；77/77 座標經人工定位並複核；每校區筆數 26/31/12/8 |
| W2 | 地圖首屏：campus-buildings.geojson、3D 建物、77 標記、搜尋 | `add-map-landing-view` | W1 資料凍結 | 海大建物（56 棟扣除已記錄的排除項）100% 有樓層與來源；首屏傳輸 ≤ 2.5 MB；基隆 69/69 標記可見可點（馬祖 8 點於 W4） |
| W3 | 全景：WebP 三級、links.json、northOffset | `add-panorama-viewer` | W1 完成、G0-1/G0-2 通過 | 77/77 有 thumb/2k/4k；全景總量 ≤ 95 MB；連結圖單一連通（每校區） |
| W4 | 馬祖切換：北竿座標、3D 建物、8 點 | `add-matsu-campus-switch` | W2、W3 完成 | 8/8 馬祖點座標落在北竿校區範圍；切換不重新載入頁面；顯示 `way/237174204` 內 7 棟建物（已查證樓層拉伸、未查證繪輪廓） |
| W5 | 部署與舊站導流、混合內容修正 | `add-deploy-and-legacy-redirect` | G0-4 已裁定（通過或核准校內主機退場）、G0-5~G0-7 通過、W2-W4 完成 | 0 個混合內容；舊 URL 100% 有對應；可在 1 小時內切換到校內主機 |

## 5. 外部事實查證規則

spec、design、文案與資料中所有來自外部的事實（校區建築樓層、景點介紹、馬祖校區資訊、OSM 標籤、MapLibre / Photo Sphere Viewer / Cloudflare 行為與限制），都必須查證後才能寫入，不得憑印象。

- 查證工具順序：Felo search（smart-search skill）優先；失敗或結果不足時改用其他 web search；技術文件直接讀官方文件頁。
- 每項事實必須記錄：結論、來源 URL、查核日期、信心等級（高 / 中 / 低）。校內事實（樓層、建物名稱、校址）優先採用 `ntou.edu.tw` 網域的官方頁面或校方書面回覆；第三方網站只能作輔助。
- 查證紀錄存放在 `docs/fact-check/`，每個 change 一個檔案（例如 `docs/fact-check/add-map-landing-view.md`），PR 審閱時一併檢查。
- 信心等級為「低」的事實不得作為驗收標準的依據，必須升級來源（例如向校方確認）或在 spec 中改為待確認。
- 下表的「已查證」項目由 Kiro 於 2026-12-30 讀取官方文件確認；「待查證」項目已列入各 change 的 tasks。

| ID | 事實 | 用於 | 狀態 | 來源 / 要求 |
|---|---|---|---|---|
| F-01 | Cloudflare Pages 單一檔案上限 25 MiB；Free 方案最多 20,000 個檔案 | change 3、5 | 已查證（2026-12-30，高） | https://developers.cloudflare.com/pages/platform/limits/ |
| F-02 | `_redirects` 最多 2,000 條靜態 + 100 條動態轉址；`_headers` 最多 100 條規則 | change 5 | 已查證（2026-12-30，高） | 同 F-01 |
| F-03 | Pages 部署保留 30 天，或最近 100 次部署 + 目前 production；可 rollback | change 5 | 已查證（2026-12-30，高） | 同 F-01 |
| F-04 | Photo Sphere Viewer VirtualTourPlugin 支援 `positionMode: 'gps'`，節點以 `[lng, lat]` 定位連結；可用 `panoData` / `sphereCorrection` 校正朝向 | change 3 | 已查證（2026-12-30，高） | https://photo-sphere-viewer.js.org/plugins/virtual-tour.html |
| F-05 | PSV 中 `panoData.poseHeading` 與 `sphereCorrection` 的確切語意（northOffset 應對應哪一個） | change 3 | 待查證 | PSV 官方 config 文件 |
| F-06 | Marzipano 已封存（不選用的理由） | change 3 design | 待查證 | GitHub 儲存庫頁面 |
| F-07 | 行動裝置 WebGL `MAX_TEXTURE_SIZE` 常見為 4096 | change 3 | 待查證 | WebGL 統計資料或 MDN；至少兩個來源 |
| F-08 | MapLibre GL `fill-extrusion` 以屬性驅動高度的方式與版本 | change 2 | 待查證 | MapLibre 官方 style spec |
| F-09 | 免費、免金鑰且可商用/校用的向量底圖服務與其署名要求 | change 2、4 | 已查證三候選，待 G0-7 決定（2026-12-31，高；台灣切片體積中） | 見 `docs/fact-check/add-map-landing-view.md`（OpenFreeMap、Protomaps 自託管 PMTiles、MapTiler 條款與比較表） |
| F-10 | 基隆三校區 56 棟與馬祖校區 7 棟（合計 63 棟）建物各自的樓層數 | change 2、4 | 部分完成：基隆 19/56、馬祖 2/7（合計 21/63 已查證，42/63 待查；2026-12-31，高） | 見 `docs/fact-check/add-map-landing-view.md`、`docs/fact-check/add-matsu-campus-switch.md` 與 `docs/fact-check/building-levels-todo.md`；其餘須校舍清冊或現場觀察 |
| F-11 | 馬祖校區地址（連江縣北竿鄉坂里村 59 號）與座標 | change 1、4 | 已查證（2026-12-30，高） | 見 `docs/fact-check/add-spot-data-layer.md`（`matsu.ntou.edu.tw`、`bmb.ntou.edu.tw`、OSM `way/237174204`） |
| F-12 | 77 個景點介紹文案引用的事實（建物年份、用途、系所） | change 1 | 待查證（逐點） | 官網或校方確認，記錄在文案 PR |
| F-13 | OSM 資料（ODbL）衍生資料庫的署名與分享要求 | change 2 | 待查證 | https://www.openstreetmap.org/copyright 與 ODbL 全文 |
| F-14 | Cloudflare Pages preview 部署的存取控制方式（Access） | change 5 | 已查證，僅保護預覽網址（2026-12-30） | [查核紀錄](../docs/fact-check/add-deploy-and-legacy-redirect.md) |
| F-15 | `_redirects` 預設狀態碼 302（需明寫 301）；不支援依 query 參數比對；不支援 404/410 等非轉址狀態碼；轉址優先於靜態檔案 | change 5 | 已查證（2026-12-30，高） | https://developers.cloudflare.com/pages/configuration/redirects/ |
| F-16 | Pages 會把 `/x.html` 轉到 `/x`；找不到檔案且無根目錄 `404.html` 時退回根 `index.html`（SPA fallback） | change 5 | 已查證（2026-12-30，高） | https://developers.cloudflare.com/pages/configuration/serving-pages/ |
| F-17 | 子網域（ntou.edu.tw 的 DNS 不在 Cloudflare）以 CNAME 綁定 Pages 自訂網域的步驟與驗證方式 | change 5 | 已查證，先於 Pages 登錄再設定 CNAME（2026-12-30） | [查核紀錄](../docs/fact-check/add-deploy-and-legacy-redirect.md) |
| F-18 | 舊站約 30 個系所 `http://` 外連目前是否支援 https | change 5 | 已檢查 33 個入口，29 個可用，4 個待確認（2026-12-30） | [查核紀錄](../docs/fact-check/add-deploy-and-legacy-redirect.md) |
| F-19 | 舊站地圖圖片 `www.oga.ntou.edu.tw/.../新地圖-2.jpg`、`map_layout_20190730_EG.jpg` 的 https 版本是否可用與授權 | change 5 | 兩圖本機 200，GitHub 憑證驗證失敗，授權待 G0-3（2026-12-30） | [查核紀錄](../docs/fact-check/add-deploy-and-legacy-redirect.md) |

## 6. 不在範圍內（整個專案）

- 遷移、重建或反組譯 Unity 場景、NPC、碰撞。
- 重新拍攝全景（可列為後續提案）。
- 室內導航、即時定位導航、帳號系統、後端 API、資料庫。
- 沿用舊站 info_zh/info_en 作為介紹文案。

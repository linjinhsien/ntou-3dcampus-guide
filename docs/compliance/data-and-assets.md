# 資料與素材盤點（授權、義務、Gate 0 對照）

查核日期：2026-12-31。對照基準：`web/index.html` 頁尾、`data/LICENSE-ODbL.md`、`gate0.json`（目前 G0-1～G0-8 全部 `pending`）、`openspec/ROADMAP.md` §3。軟體套件另見 [`software-licenses.md`](software-licenses.md) 與 [`THIRD_PARTY_LICENSES.md`](THIRD_PARTY_LICENSES.md)。

## 閱讀方式

- **本文件不提供法律結論。** 只記錄可驗證的事實（官方原文、repo 內容）與「是否已在頁面上做到」。凡需要法律判斷，標為「需人工／法務確認」並寫明理由。
- 「目前是否已履行」只比對 repo 現況，不等於「合規」。`gate0.json` 全為 `pending`，不得視為任何一項已通過。
- 外部事實的查證方式：Felo search 在此環境未設定金鑰（無 `~/.config/felo/config.json` 與 `FELO_API_KEY`），改直接讀官方頁面。每項附來源、查核日期、信心等級。

## 外部事實紀錄

| ID | 結論（摘要原文） | 來源 URL | 查核日期 | 信心 |
|---|---|---|---|---|
| L-1 | OSM 資料以 ODbL 授權；使用時須「提供 OpenStreetMap 的署名」並「說明資料以 ODbL 提供」；若改作或據以建置，結果只能以相同授權散布；可連到版權頁表示授權 | <https://www.openstreetmap.org/copyright> | 2026-12-31 | 高 |
| L-2 | OpenFreeMap 公共服務允許商用，署名為必要：「OpenFreeMap © OpenMapTiles Data from OpenStreetMap」，其中 OpenMapTiles 與 OpenStreetMap 兩部分為授權所要求，OpenFreeMap 部分選填；使用 MapLibre 時會自動加上；免費公共實例無 SLA | <https://openfreemap.org/> | 2026-12-31 | 高 |
| L-3 | OpenFreeMap 服務條款：服務以現狀提供、可能隨時中止；整合者須年滿 18 歲且有權代表組織；條款最後更新 2026-12-19 | <https://openfreemap.org/tos/> | 2026-12-31 | 高 |
| L-4 | OpenMapTiles 圖磚結構為 BSD + CC-BY；使用者仍須遵守 ODbL 並署名 OSM 與 OpenMapTiles，範例署名為「© OpenMapTiles © OpenStreetMap contributors」 | <https://openmaptiles.org/docs/> | 2026-12-31 | 高 |
| L-5 | OSMF「Substantial」指引（2014-06-06 董事會背書的社群指引）：一次性擷取少於 100 個 Feature 視為非 Substantial；「重複的小量擷取視為一次大量擷取」；使用範圍明顯超過指引時，原文建議諮詢律師或直接署名並回饋 | <https://osmfoundation.org/wiki/Licence/Community_Guidelines/Substantial_-_Guideline> | 2026-12-31 | 高（指引原文）；是否適用於本專案：無法由此判斷 |
| L-6 | ODbL 全文（衍生資料庫須同授權、署名、提供修改檔、不得加技術限制） | <https://opendatacommons.org/licenses/odbl/1-0/> | 2026-12-31 | 高（沿用 `docs/fact-check/add-map-landing-view.md` F-13 的查證，本次未重讀全文） |
| L-7 | 本專案頁面實際使用的底圖樣式為 `https://tiles.openfreemap.org/styles/liberty`；`attributionControl: false`，因此署名只靠頁尾 | `web/src/map.js` 第 9、57 行 | 2026-12-31 | 高（repo 內容） |
| L-8 | 舊站檔案 `Last-Modified` 皆為 2020-03-25；全景為 2019 年 Insta360 拍攝，無 EXIF GPS | `openspec/ROADMAP.md` §1.1、§1.3 | 2026-12-31 | 中（轉引自盤點文件，本次未重新抓取舊站） |

## 資料與素材逐項

### campus-buildings.geojson（OSM 衍生資料庫，ODbL）

- **授權或狀態**：專案自述為 OpenStreetMap 資料的衍生資料庫，依 ODbL v1.0 發布（`data/LICENSE-ODbL.md`）。涵蓋基隆 `relation/5473923` 56 棟與馬祖 `way/237174204` 7 棟，共 63 棟，並經人工清錯與補樓層。
- **需履行的義務**（依 L-1、L-6 與 `data/LICENSE-ODbL.md`）：標示 OpenStreetMap 並說明以 ODbL 提供；再散布時沿用 ODbL 並附授權全文或 URI；提供完整衍生資料庫供下載；不混入與 ODbL 不相容的校方資料；不加限制授權權利的技術措施。
- **對應 Gate 0**：G0-8（OSM 衍生資料以 ODbL 發布，校方資料分離存放）。
- **目前是否已履行**：
  - 已做到：`web/index.html` 頁尾有 `© OpenStreetMap contributors`（連到 OSM 版權頁）、`ODbL` 連結（`./data/LICENSE-ODbL.md`）與 `buildings data` 連結（`./data/campus-buildings.geojson`）；`dist/data/` 內含 `LICENSE-ODbL.md` 與 `campus-buildings.geojson`。
  - 草稿而已：`data/LICENSE-ODbL.md` 是 G0-8 要求的「授權聲明草稿」，無人簽核；`gate0.json` 的 G0-8 仍為 `pending`。
  - **需人工／法務確認**：(1) 樓層欄位來源含非 OSM 的官方頁面與第三方（建築師事務所、承造商）頁面，這些來源資訊以何種方式併入、是否另有授權條件，需人工判斷；(2) 「校方資料另存」的界線由誰認定。

### campus-boundaries.geojson（OSM 衍生的校區邊界）

- **授權或狀態**：檔內 `source` 欄註明 `Derived from OpenStreetMap relation/5473923 …`，即 OSM 衍生資料。`web/src/map.js` 以 `?raw` 匯入，內容會被打包進 `dist/assets/map-*.js`，不以獨立檔案出現在 `dist/data/`。
- **需履行的義務**：同上一項（L-1、L-6）：署名與 ODbL 說明；是否須比照 `campus-buildings.geojson` 提供可下載檔，**需人工／法務確認**。
- **對應 Gate 0**：G0-8。
- **目前是否已履行**：**未涵蓋**。`data/LICENSE-ODbL.md` 只提到 `campus-buildings.geojson`，沒有提到此檔；頁尾連結也未涵蓋。這是文件缺口，不是法律結論。後續處理（修改 `data/LICENSE-ODbL.md`）不在本工作包「可修改檔案」內，請協調者指派。

### spots.geojson（來自 OSM 的 candidate 座標）

- **授權或狀態**：`data/spots.geojson` 共 77 筆，其中 47 筆 `coord_status: candidate`、`coord_source: overpass-candidate`（座標由 `scripts/fetch-overpass-candidates.mjs` 以名稱比對 OSM 後自動帶入，備註如「OSM 自動候選比對：祥豐校門（node/5255271950）」），其餘 30 筆 `missing`。0 筆 `verified`。這 47 筆經 `npm run spots:export` 後出現在 `dist/data/spots.public.geojson`（已確認為 `candidate` 狀態、座標原樣輸出）。`data/LICENSE-ODbL.md` 明說：景點資料「不屬本授權範圍」，且「OSM 產生的 candidate 座標，其授權義務尚待確認（G0-8）」。
- **需履行的義務**：**需人工／法務確認。** 理由：(1) 這些座標是否構成 OSM 資料庫的衍生資料庫，取決於 ODbL 對「Substantial」與「Derivative Database」的適用，這是法律判斷；(2) L-5 的 OSMF 指引以「Feature 數量、一次性或重複擷取」為準，本專案 47 點出自同一個 Overpass 查詢流程，且與 `campus-buildings.geojson` 同來源，是否應合併計算無法由事實直接得出；(3) 這些座標最終會由人工依全景重新定位（`coord_note` 寫明「待人工依全景移至實際拍攝點」），人工定位後的座標與 OSM 的關係是另一個需判斷的問題。
- **對應 Gate 0**：G0-8。
- **目前是否已履行**：**未決定**。保守事實：頁尾已署名 OSM 並說明 ODbL，但頁尾的 `buildings data` 連結只指向建物檔，沒有指向景點檔；`data/LICENSE-ODbL.md` 明示景點不在其範圍。在法務有結論前，維持現狀：座標一律標 `candidate`，**不得標 `verified`**。

### OpenFreeMap／OpenMapTiles／OpenStreetMap 底圖圖磚

- **授權或狀態**：頁面載入 OpenFreeMap 公共服務的 `liberty` 樣式（L-7）。OpenFreeMap 允許商用、免金鑰、無 SLA、可能隨時中止（L-2、L-3）；圖磚 schema 為 OpenMapTiles，資料為 OSM（L-4）。
- **需履行的義務**：署名「OpenMapTiles」與「OpenStreetMap」兩部分為授權所要求，「OpenFreeMap」選填（L-2）；說明資料以 ODbL 提供（L-1）；整合者須年滿 18 歲並有權代表組織接受條款（L-3）。
- **對應 Gate 0**：G0-7（第三方底圖圖磚的使用條款與署名要求）。G0-4 的退場方案（校內靜態主機）若改用自託管圖磚，須重新盤點，見 `docs/fact-check/add-map-landing-view.md` F-09。
- **目前是否已履行**：
  - 已做到（字面比對）：頁尾含 `© OpenStreetMap contributors`、`© OpenMapTiles`、`OpenFreeMap` 三段，與 L-2、L-4 的署名字樣一致。因 `attributionControl: false`，MapLibre 自動署名已關閉，頁尾是唯一署名位置。
  - **需人工／法務確認**：(1) 頁尾位置與可見度是否滿足 OSM「browsable map」署名要求（OSM 版權頁指出不同使用方式有不同顯示規則，細則在 OSMF 署名指引，本次未讀）；(2) 以校方名義接受 OpenFreeMap 條款的代表權（L-3，屬校方）；(3) 無 SLA 的服務能否作為正式站台依賴，屬 G0-7 與 G0-4 的人為決定。
  - `gate0.json` 的 G0-7 仍為 `pending`。

### 2019 全景圖（77 張）

- **授權或狀態**：**未取得授權，不得公開。** 著作權歸屬與再利用授權（含轉檔、降階、加熱點）未確認（G0-1 `pending`）；畫面中可辨識人臉、車牌的處理方式未決定（G0-2 `pending`）。`ROADMAP.md` §3：Gate 0 未全過前，任何含 2019 全景圖的版本都不得公開部署，含 Cloudflare preview URL。2019 年拍攝、無 EXIF GPS（L-8）。
- **需履行的義務**：取得校方或拍攝者書面授權並記錄範圍（G0-1）；訂定遮蔽原則與遮蔽清單（G0-2）。授權與肖像權的判斷屬**需人工／法務確認**。
- **對應 Gate 0**：G0-1、G0-2（另 G0-4 影響託管位置）。
- **目前是否已履行**：**未履行。** repo 防護現況：`.gitignore` 含 `pano/` 與 `web/public/pano/`；`dist/pano/` 只有 `index.json`（`{}`，無圖檔）；`npm run validate:panoramas` 為驗證入口。`CONTRIBUTING.md` 與 PR 範本要求不提交任何全景檔。
- 補充：圖檔本身不在 repo，`data/spots.geojson` 的 `pano.source_url` 只記舊站網址，不含圖片。

### 舊站名稱與文字（景點名稱、介紹字串、校徽等）

- **授權或狀態**：**未確認**（G0-3 `pending`）。景點名稱（`name_zh`、`name_en`）取自舊站選單，並出現在 `dist/data/spots.public.geojson`。舊站 `info_zh`／`info_en` 平均約 4.94 字且有錯字，ROADMAP 規定不得沿用為介紹文案。校徽尚未使用於 `web/`（`web/index.html` 與 `web/src` 中查無校徽圖檔引用）。
- **需履行的義務**：校方確認舊站文字、校徽、名稱的使用許可（G0-3）。短名稱是否受著作權保護、名稱與校徽的使用條件，**需人工／法務確認**。
- **對應 Gate 0**：G0-3。
- **目前是否已履行**：**未履行。** 新撰文案的 `desc_status` 非 `approved` 時，`scripts/export-public-spots.mjs` 不輸出 `desc_zh`／`desc_en`（程式內註解 AC6），這只限制介紹文案，不處理名稱。
- 補充：校名「國立臺灣海洋大學」與網站名稱的使用屬校方事務，不在本文件判斷。

### 舊地圖圖片（`www.oga.ntou.edu.tw/.../新地圖-2.jpg`、`map_layout_20190730_EG.jpg`）

- **授權或狀態**：**未取得授權，不納入。** 依 `ROADMAP.md` F-19：兩圖本機測得 200，但 GitHub 環境憑證驗證失敗，授權待 G0-3。
- **需履行的義務**：取得校方許可前不複製、不轉載、不引用到新站；舊站原本用 `http://` 引用，新站不重現（BUG-2）。是否得以連結而不複製，**需人工／法務確認**。
- **對應 Gate 0**：G0-3。
- **目前是否已履行**：**已履行（以現況為準）**：`web/` 與 `data/` 沒有這兩張圖，也沒有引用該網址。後續若有人加入，應被 PR 範本的 Gate 0 欄攔下。

## 項目與 Gate 0 對照

| Gate 0 | 內容 | 本文件涉及項目 | `gate0.json` |
|---|---|---|---|
| G0-1 | 全景圖著作權與授權 | 2019 全景圖 | pending |
| G0-2 | 全景圖肖像權 | 2019 全景圖 | pending |
| G0-3 | 舊站文字、校徽、名稱 | 舊站名稱與文字、舊地圖圖片 | pending |
| G0-7 | 第三方底圖條款與署名 | OpenFreeMap／OpenMapTiles／OSM 底圖 | pending |
| G0-8 | OSM 衍生資料 ODbL 與資料分離 | campus-buildings、campus-boundaries、spots 的 OSM candidate 座標 | pending |

G0-4、G0-5、G0-6 屬託管、網域、轉址，與資料素材授權無直接對應，不在本文件逐項處理。

## 待人工／法務確認清單

1. `spots.geojson` 的 47 筆 OSM candidate 座標是否構成衍生資料庫，以及該如何署名與提供（G0-8）。
2. `campus-boundaries.geojson` 是否納入 `data/LICENSE-ODbL.md` 與下載連結（G0-8）。
3. `campus-buildings.geojson` 併入的非 OSM 樓層來源之使用條件（G0-8）。
4. 頁尾署名的位置與可見度是否滿足 OSM 與 OpenFreeMap 的要求；校方代表接受 OpenFreeMap 條款（G0-7）。
5. 全景圖著作權、肖像權（G0-1、G0-2）；舊站名稱、文字、校徽、舊地圖圖片（G0-3）。
6. 預編譯 libvips（LGPL-3.0-or-later）對建置期輸出的影響，見 `software-licenses.md` §3。

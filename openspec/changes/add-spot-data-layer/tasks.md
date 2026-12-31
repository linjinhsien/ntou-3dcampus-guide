# Tasks

## 1. Gate 0 前置確認

- [ ] 1.1 確認 G0-3（舊站名稱與文字使用許可）有負責人與回覆期限，驗證：ROADMAP.md §3 表格中 G0-3 的負責欄已填
- [x] 1.2 以 Felo search 優先、其他 web search 備援，查證 F-11（馬祖校區地址與座標，需海大官網或馬祖校區官網等 `ntou.edu.tw` 來源，至少兩個來源），記錄於 `docs/fact-check/add-spot-data-layer.md`，驗證：紀錄含結論、來源 URL、查核日期、信心等級，且信心等級為「高」
- [x] 1.3 spots.json（依使用者指示改由舊站 index_zh/index_en、map_data.js、index.html 爬取重建）提交到 `data/source/spots.json`，驗證：檔案 77 筆、`pos` 唯一（`jq 'length'` 與去重計數皆為 77）

## 2. Schema 與資料骨架

- [x] 2.1 撰寫 `data/schema/spot.schema.json`（欄位見 design D2），驗證：以 1 筆正確與 5 筆刻意錯誤的範例測試，正確通過、錯誤全部被擋
- [x] 2.2 撰寫轉換腳本，把 spots.json 轉成 `spots.geojson`（geometry 為 null、舊 info 放入 `aliases`、`desc_status=missing`），驗證：輸出 77 個 Feature，且 `pos` 集合與 source 相同
- [x] 2.3 撰寫 `data/source/README.md`，記錄 77/76/75 差異、p68、g01、p08 處置結論與理由，驗證：文件中三個 ID 都有結論
- [x] 2.4 建立 `data/source/errata.md`，記錄名稱錯字（含 p37）與修正，驗證：p37 有一筆紀錄

## 3. 資料驗證

- [x] 3.1 實作跨筆驗證（ID 唯一、一一對應、26/31/12/8、無 http、desc 不等於舊 info、定位者 ≠ 複核者），每條規則各有一個會失敗的測試資料，驗證：測試全部通過
- [x] 3.2 實作 `--draft` 與 `--release` 兩種模式，`--draft` 印出各校區座標與文案進度表，驗證：在骨架資料上 `--draft` 成功並顯示 0/77 verified，`--release` 失敗
- [x] 3.3 在 CI 加入資料驗證（PR 跑 `--draft`），並在 README 寫明本地執行方式，驗證：刻意壞掉資料的測試 PR 讓 CI 失敗（2026-12-30 以 PR #4 確認：資料驗證步驟失敗並指出 p12 name_en；PR 已關閉未合併）

## 4. 校區邊界

- [x] 4.1 繪製 `campus-boundaries.geojson`（祥豐、北寧、濱海、馬祖北竿），驗證：馬祖多邊形包含 (26.21554, 119.97453)，且不與南竿重疊
- [x] 4.2 實作「點在多邊形內（含 30 公尺緩衝）」驗證，驗證：放一個南竿座標的測試點會失敗

## 5. 77 點人工定位

5.2–5.5 使用 README「每校區一個定位 PR」的 `spots:review` 指令。已由 `tests/review-spots.test.mjs` 驗證清單筆數、定位與獨立複核流程、錯誤時保留原檔。各校區仍以真實人工複核筆數驗收。

- [x] 5.0 本機定位輔助工具 `tools/locator`，重用 spots:review 與 validate-data 的規則，驗證：單元測試涵蓋「同人複核被拒」「校區外座標被拒」「南竿座標被拒」，且 `npm test` 通過（tests/locator.test.mjs 三項通過，npm test 46/46 通過，操作截圖見 tools/locator/screenshots/）
- [x] 5.1 以 Overpass 產生候選座標並標為 `candidate`，驗證：`--draft` 進度表顯示候選數（預期約 43/69；實測 2026-12-30 為 47/69：祥豐 19、北寧 21、濱海 7）
- [ ] 5.2 祥豐 26 點人工定位與複核（一個 PR），驗證：`--draft` 顯示祥豐 26/26 verified（候選座標已補到祥豐 7 個缺漏中的 1 個；其餘需人定位，見 `docs/fact-check/gap-fill-summary.md`）
- [ ] 5.3 北寧 31 點人工定位與複核（一個 PR），驗證：北寧 31/31 verified
- [ ] 5.4 濱海 12 點人工定位與複核（一個 PR），驗證：濱海 12/12 verified
- [ ] 5.5 馬祖 8 點人工定位與複核（一個 PR），驗證：馬祖 8/8 verified 且全部落在北竿多邊形內

## 6. 文案流程

- [ ] 6.1 在 `docs/content-guide.md` 寫明文案規範（字數範圍、語氣、中英對照、時效標註、審閱流程），驗證：審閱人確認文件（文件已撰寫，待審閱人確認）
- [ ] 6.2 每篇文案引用的事實（F-12：建物年份、用途、系所）以 Felo search / web search 查證，來源 URL 與查核日期寫在該文案 PR 描述中，`desc_status` 才能改為 `approved`，驗證：審閱人抽查 10 篇，10/10 都有來源（2026-12-31 已將 PR #17 的 30 筆雙語草稿依 `content-guide.md` 規範修訂並寫入 `data/spots.geojson`，`desc_status: "draft"`、22 基隆 + 8 馬祖，22 個不重複來源 URL 全數實測 HTTPS 200，可於 `npm run locator` 審閱，待非撰稿人逐筆抽查與核准）（2026-12-31 PR #27：再新增 8 篇有 ntou.edu.tw 來源的草稿，累計 38 篇 draft、39 筆因查無可靠來源維持 missing；仍無任何 approved，需非撰稿人逐筆審閱，p35、p55 有來源疑點見 `docs/fact-check/add-spot-data-layer.md`）
- [x] 6.3 確認建置在 `desc_status != approved` 時不輸出文案，驗證：以一筆 draft 測試資料建置後輸出中不含該文案

## 7. 整合驗收

- [ ] 7.1 `validate-data --release` 在完整資料上通過，驗證：AC1-AC7 逐條勾選並附指令輸出

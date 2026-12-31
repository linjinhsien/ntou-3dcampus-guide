# Preview 空白地圖診斷

## 結論
main（6b1044e）在正常網路下地圖與 3D 建物都會顯示（`keelung-3d-default.png`、`keelung-3d-zoom17.png`）。
**可重現的空白根因**：`map.js` 以 `await map.once('load')` 等待，沒有逾時與錯誤處理。MapLibre 的 `load` 要等首批底圖圖磚全部完成；
圖磚請求卡住（不失敗也不回應）時 `load` 永遠不觸發，`createMap` 永遠不 resolve，建物／景點圖層都不會加入，畫面空白且沒有任何訊息。
style 請求卡住時同樣永遠空白（`fetch` 無逾時）。

## 環境與證據
- Chromium：`/opt/hatch/bin/hatch-chromium-sandbox`（沙箱無法連 loopback，也無外網；以 Playwright `context.route` 由 Node 代理 `http://app.test` → `vite preview`，OpenFreeMap 由 Node 代抓）。WebGL2 可用（swiftshader 旗標）。
- 無 CSP：`data-markers=53 pitch=45 buildingsVisible=true zoom=15.33 loaded=true`，console 僅有 swiftshader 的 ReadPixels 警告與 `Expected value to be of type number, but found null`（levels 為 null 的平面建物，無害）。
- 套用 `deploy/headers.json` 的 CSP（移除 upgrade-insecure-requests 因為 http）：行為相同，**無 CSP violation**。liberty 的 style／sprite／glyphs／tiles 皆在 `tiles.openfreemap.org`，CSP 不是根因，未改 CSP。
- WebGL2 偵測：true；bounds／zoom：中心 25.1482,121.7747、zoom 15.33、pitch 45，校區在首屏；資料 fetch 路徑 200。這些都排除。
- 修復前行為（程式邏輯）：圖磚 `/planet/` 請求無回應 → 20 秒後 `load` 仍未觸發，`map-retry`/notice 不存在，`data-markers` 永不出現。
- 修復後：
  - 圖磚卡住：`tiles-hang-slow-notice.png`，逾時後仍加入建物與景點，並顯示「底圖載入緩慢…」。
  - style 卡住：`style-hang-error-retry.png`，console `TimeoutError: signal timed out`，顯示「地圖載入失敗，改以清單呈現。(signal timed out)」、重試鈕、清單 fallback。

## 修了什麼
- `web/src/map.js`：fetch 加 20s 逾時；`whenLoaded` 等 `load` 並有 20s 逾時（style 已載入則降級為 `mapSlow` 警告繼續，否則 reject 並 `map.remove()`）。
- `web/src/main.js`、`web/index.html`、`web/src/style.css`、`web/src/i18n.js`：錯誤訊息（含原因）顯示在 `#notice`，`#map-retry` 重試鈕，清單 fallback；新增 `mapSlow` 文案。
- `e2e/map.spec.mjs`：style 失敗顯示錯誤與重試的測試（沙箱無外網，未能在此執行）。

## 未改與注意
- 預設 zoom/bounds：現況（zoom 15.3，第五宿舍須入鏡）下 3D 已可見但偏小；放大至 zoom 17 才清楚（`keelung-3d-zoom17.png`）。未改以免破壞既有「第五宿舍須在首屏」測試，由上層決定。
- 正式站 preview（b20fcbcf）非最新 main，無法從沙箱連線驗證；實際空白若非圖磚／style 卡住，需以該站的 console/network 再確認。

## 第二輪：首屏 loading + 平行載入
正式站（ntou-3dcampus-guide.pages.dev）已是 main PR#44 的新 3D，並非舊版；初開空白 20–30 秒、資料無 404，原因是初始化串行 await 且無 loading 提示。

### 改前串行順序（`web/src/main.js` / `map.js`）
1. `start()`：`await fetch(spots.public.geojson)` →
2. `await Promise.all([pano/index.json, links.json])` →
3. `loadMap()`：`await import('./map.js')`（約 1 MB maplibre chunk 到此才開始下載）→
4. `createMap`：`await Promise.all([style, campus-buildings.geojson])` → `await whenLoaded(map)`。
總時間約等於各段相加；且畫面在第 4 步完成前沒有任何提示。

### 改後
- `web/index.html`：內嵌 `<style>` 與 `#boot`（spinner +「地圖載入中… / Loading map…」），不依賴 JS/CSS chunk；HTML 到達即可見。
- `main.js` 模組一執行即同時發出：`import('./map.js')`、style、campus-buildings、spots、pano index、links（皆 20s 逾時）。`createMap` 接收已發出的 promise（`styleData`、`buildingsPromise`），不再自行串行抓取。
- `loadMap` 的 `finally`、`showList`、`start()` 失敗都會移除 `#boot`；失敗仍走 68f31bf 的 mapError + 重試（重試時重新平行發出）。`map.js` 的 `whenLoaded` 逾時/`mapSlow` 行為不變。
- 實測請求順序（改後）：map chunk、campus-buildings、liberty style、spots、pano index、links 在約 +310ms 同時發出。

### 截圖
- `loading-visible.png`：外部（style/tiles）回應延遲 6 秒時，首屏已顯示 loading。
- `3d-loaded-parallel.png`：載入完成後基隆 3D 建物可見，`#boot` 已移除。

# 驗證圖

- `cavitation-tunnel-model-render.png`、`dorm5-model-render.png`：以 matplotlib 依 `data/campus-buildings.geojson` 與 `web/src/building-model.js` 同一套分類、顏色、高度規則繪製的 model render，不是瀏覽器截圖。
- 本環境沒有可用的 Playwright Chromium（下載失敗，`/opt/meta-chromium` 需要 Hatch 政策才能啟動），因此 e2e 未執行；圖例文字已同步更新 `e2e/labels.spec.mjs`，待有瀏覽器的環境執行。
- 第五宿舍外形為估計值，非 OSM 實測。

# Tasks

## 1. 渲染模型

- [x] 1.1 `building-model.js` 新增 `DEFAULT_UNKNOWN_LEVELS`、`unknown-default` 分類與顏色，驗證：`tests/building-model.test.mjs` 高度與分類案例通過
- [x] 1.2 真實資料分類計數為 25 已查證 / 14 下限 / 25 未查證 / 1 碼頭且 `levels` 不被填補，驗證：`tests/building-model.test.mjs` 真實資料案例通過

## 2. 地圖與圖例

- [x] 2.1 `map.js`、圖例 HTML、i18n、CSS 改用 `unknown-default`，驗證：`npm run build` 成功；沙箱無瀏覽器，`artifacts/extrude-unknown/` 為由渲染模型產生的示意圖，非瀏覽器截圖，e2e 尚待在有 Chromium 的環境執行
- [x] 2.2 更新 e2e 期望（高度 10.5、紫色、圖例文字），驗證：`e2e/labels.spec.mjs` 已同步修改

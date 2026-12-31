# Tasks

## 1. 資料與驗證

- [x] 1.1 5 個 way 加上 `kind: "minor"`，`levels` 維持 `null`，驗證：`tests/building-model.test.mjs` 真實資料案例通過
- [x] 1.2 `validate-buildings` 接受 `minor` 並單獨計數，驗證：`npm run validate:buildings` 與 `tests/levels-min.test.mjs` 通過

## 2. 渲染

- [x] 2.1 `minor` 分類、高度 0、灰色平面圖層與圖例，驗證：`tests/building-model.test.mjs` 通過、`npm run build` 成功

# 外部事實查證紀錄：`add-panorama-viewer`

查核日期：2026-12-30。本次未使用 Felo search。

## F-05：northOffset 與 PSV 朝向參數（信心：高）

- `sphereCorrection` 用來修正全景朝向；圖檔若含 XMP pose 資料，會先套用 pose 再套用 `sphereCorrection`。
- 本專案的做法：northOffset 定義為全景正中央（yaw 0）面向的羅盤方位，熱點 `yaw = 方位角 - northOffset`。因此 **northOffset 不需對應任何 PSV 參數**，不設定 `sphereCorrection` 或 `poseHeading`。
- 來源：<https://photo-sphere-viewer.js.org/guide/config.html>、<https://photo-sphere-viewer.js.org/guide/adapters/equirectangular.html>

## F-06：Marzipano（信心：高）

GitHub 儲存庫 `google/marzipano` 為 archived，最後 push 2023-10-08。來源：<https://github.com/google/marzipano>（以 GitHub API 查詢）。

## F-07：行動裝置 `MAX_TEXTURE_SIZE`（信心：中）

- MDN 指出實務上幾乎所有系統至少支援 4096：<https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices>
- Web3D Survey（WebGL1）：全部回報 ≥ 4096；Android 回報 ≥ 8192 者 78%：<https://web3dsurvey.com/webgl/parameters/MAX_TEXTURE_SIZE>
- 結論：4096 可作為 4k 圖的門檻。原圖寬 6912，超過部分裝置上限。抽樣來自造訪特定網站的瀏覽器，不代表全部裝置。

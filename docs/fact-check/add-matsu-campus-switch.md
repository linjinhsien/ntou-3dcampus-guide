# 馬祖校區切換查核紀錄

## 北竿校址與底圖

- 查核日期：2026-12-30
- 校址與座標：沿用 [F-11 查核紀錄](add-spot-data-layer.md#f-11馬祖校區地址與地理座標)。[校區官網](https://matsu.ntou.edu.tw/p/412-1046-11164.php?Lang=zh-tw) 與 [OSM 校區範圍](https://www.openstreetmap.org/way/237174204) 對應北竿鄉坂里村 59 號。信心等級高。
- 底圖來源：[OpenFreeMap Liberty](https://tiles.openfreemap.org/styles/liberty)。Chromium 實測切換後可見北竿大道、支路及東南側海岸線。信心等級高，限截圖當時的可見範圍。
- 測量方式：執行 `npm run test:e2e -- campus-live.spec.mjs`，基隆首屏網路閒置後開始計算 Chromium CDP 的 `Network.loadingFinished.encodedDataLength`，切到馬祖後等待地圖與網路閒置。1280 × 720 視窗實測新增 62,469 bytes，低於 1 MB。未進行後續平移或縮放。8 個拍攝點仍未定位，補齊後須再測。

![北竿校區實測底圖](../screenshots/w4-matsu.png)

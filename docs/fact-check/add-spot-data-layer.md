# 外部事實查證紀錄：`add-spot-data-layer`

依 [`openspec/ROADMAP.md`](../../openspec/ROADMAP.md) §5 規範記錄本 change 所引用的外部事實、來源 URL、查核日期與信心等級。

## F-11：馬祖校區地址與地理座標

- **結論**：
  - 國立臺灣海洋大學馬祖校區正式地址為 **210 連江縣北竿鄉坂里村 59 號**（英文：`No. 59, Banli Vil., Beigan Township, Lienchiang County 210, Taiwan (R.O.C.)`），位於連江縣**北竿鄉**坂里社區、緊鄰坂里沙灘與北竿遊客中心，原址為坂里國小（民國 107 年 7 月接手整建、108 年 9 月 19 日正式開學），**並非南竿**。
  - 校區主基地多邊形（OpenStreetMap `way/237174204`）範圍約為緯度 `26.21503°N – 26.21604°N`、經度 `119.97402°E – 119.97505°E`，幾何中心約為 **`(26.21554, 119.97453)`**（WGS84 `[119.97453, 26.21554]`），與南竿島（約 `26.15°N – 26.17°N`）隔海相距約 6 公里以上，完全不重疊。
- **查核日期**：2026-12-30
- **信心等級**：**高**（多個 `ntou.edu.tw` 官方頁面一致記載地址與原坂里國小校址，且與 OpenStreetMap `way/237174204` / Wikidata `Q118094224` 空間範圍完全吻合）
- **來源清單**：
  1. 國立臺灣海洋大學馬祖校區官網 — 校區介紹：`https://matsu.ntou.edu.tw/p/412-1046-11164.php?Lang=zh-tw`（記載「馬祖校區位於馬祖北竿坂里社區，緊鄰美麗坂里沙灘、北竿遊客中心及芹壁」及頁尾正式校址「210 連江縣北竿鄉坂里村59號」）
  2. 國立臺灣海洋大學馬祖校區官網 — 交通資訊：`https://matsu.ntou.edu.tw/p/412-1046-6775.php?Lang=zh-tw`（記載中英文正式校址「210 連江縣北竿鄉坂里村59號 / No. 59, Banli Vil., Beigan Township, Lienchiang County 210, Taiwan (R.O.C.)」）
  3. 國立臺灣海洋大學馬祖校區官網 — 地方創生新聞稿：`https://matsu.ntou.edu.tw/p/406-1046-84071,r1503.php?Lang=zh-tw`（記載「海大馬祖校區位置坐落於連江縣北竿鄉坂里村的沙灘旁……校區原址為坂里國小」）
  4. 國立臺灣海洋大學海洋生物科技學士學位學程官網 — 地理位置：`https://bmb.ntou.edu.tw/p/412-1078-5163.php?Lang=zh-tw`（記載「馬祖校區上課地點：連江縣北竿鄉坂里村59號」）
  5. OpenStreetMap `way/237174204`（含標籤 `name=國立臺灣海洋大學馬祖校區`、`disused:name=坂里國小`、`addr:full=連江縣北竿鄉坂里村59號`、`wikidata=Q118094224`）：`https://api.openstreetmap.org/api/0.6/way/237174204/full.json` 及 Mapcarta 索引頁 `https://mapcarta.com/zt/W237174204`（中心座標 `26.21554°N, 119.97453°E`）

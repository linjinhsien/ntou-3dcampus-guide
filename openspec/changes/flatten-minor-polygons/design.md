# Design

## Decisions

### D1：新增 `kind: "minor"`，不刪多邊形

沿用既有 `kind: pier` 的做法，資料保留、只改渲染。刪除會讓 `data/patches/buildings/naming.json` 的備註與 OSM 對照失去落點，也無法還原。

### D2：與碼頭共用平面圖層

`minor` 進入既有 `piers` 來源與 `campus-piers` fill 圖層，以 `render_kind` 選色，不新增圖層。

### D3：不合併、不命名

`way/367832850`（工學院）與 `way/1495010199`（無名 299 m²）不動。前者在 OSM 是一個 `building=university` 的合併輪廓，涵蓋官方地圖 #58、#60、#61；拆分需要現場或測繪依據，目前沒有。後者無法確認屬於哪一棟，維持未命名並維持紫色。

# Spec Delta

## Purpose

定義海大基隆與馬祖校區 3D 建物資料集的品質規則，確保地圖上的建物名稱與高度正確、來源可追溯、區分所屬校區，且符合 OSM 的 ODbL 授權要求。

## ADDED Requirements

### Requirement: 建物資料為獨立資料集
校內建物 SHALL 存放於獨立的 `campus-buildings.geojson`，不得在執行時直接讀取 OSM 即時資料並拉伸。資料集 MUST 以 ODbL 授權發布，且不得混入校方提供的非 OSM 資料；校方資料若要使用，MUST 另存檔案並各自標示授權。

#### Scenario: 執行時不依賴 OSM 建物
- **WHEN** 地圖載入建物
- **THEN** 建物資料只來自站內的 `campus-buildings.geojson`

#### Scenario: 授權檔存在
- **WHEN** 檢查發布產出
- **THEN** 可看到 ODbL 授權聲明與 OSM 署名

### Requirement: 每棟建物都有樓層與來源
資料集中每棟建物 MUST 有正整數樓層數，以及樓層來源（`osm`、`official`、`survey`）與查核日期。樓層 MUST 經查證；來自 OSM 的值也 MUST 經人工確認。

#### Scenario: 缺樓層
- **WHEN** 某棟建物沒有樓層數
- **THEN** 建物資料驗證失敗，並列出該建物

#### Scenario: 缺來源
- **WHEN** 某棟建物有樓層數但沒有來源或查核日期
- **THEN** 建物資料驗證失敗

### Requirement: 已知錯誤必須清除
資料集 MUST NOT 包含盤點發現的錯誤：電機二館 20 層的錯誤高度、「綜合2管」錯字、「Amungus」等非正式名稱、以及海大附中的建物。樓層數超過合理上限（以校內最高建物查證值為準）MUST 被視為錯誤。

#### Scenario: 惡搞或錯字名稱
- **WHEN** 建物名稱在禁用清單中（例如「Amungus」、「綜合2管」）
- **THEN** 建物資料驗證失敗

#### Scenario: 不合理樓層
- **WHEN** 某棟建物樓層數超過查證的校內最高樓層
- **THEN** 建物資料驗證失敗

#### Scenario: 校外同名建物
- **WHEN** 某棟建物位於海大附中範圍
- **THEN** 該建物不在資料集中

### Requirement: 建物數量與盤點一致
資料集 SHALL 以 `campus` 欄位（`keelung` 或 `matsu`）區分校區，並涵蓋基隆 OSM `relation/5473923` 內 56 棟建物中屬於海大的全部建物、海大官方基隆主校區地圖 #54 校外建物 `way/1495014006`（木蘭海洋海事教育大樓），以及馬祖 OSM `way/237174204` 內 7 棟建物（合計 64 棟：基隆 57 棟、馬祖 7 棟）。排除任何一棟 MUST 記錄理由。

#### Scenario: 建物被排除
- **WHEN** 資料集建物數少於盤點數（基隆 57 棟、馬祖 7 棟）
- **THEN** 排除紀錄中可找到每一棟被排除建物的 OSM ID 與理由

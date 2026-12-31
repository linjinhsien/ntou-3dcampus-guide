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

### Requirement: 下限樓層必須標明為下限
當某棟建物尚無已查證樓層，但有可靠證據顯示「至少 N 層」時，資料 MAY 以 `levels_min`（1~15 的整數）記錄下限。`levels_min` MUST 只在 `levels` 為 null 時存在，並 MUST 附 `levels_min_basis`（推論說明）、`levels_min_source`（`official` 或 `survey`）與 `levels_min_checked_on`；`official` MUST 附網域屬 `ntou.edu.tw` 或 `.gov.tw` 的 https 來源網址，`survey` 的來源網址 MUST 為 null。下限 MUST NOT 被當成已查證樓層，且 MUST NOT 讓發布驗證通過。

#### Scenario: 下限與樓層並存
- **WHEN** 某棟建物同時有 `levels` 與 `levels_min`
- **THEN** 建物資料驗證失敗

#### Scenario: 下限缺依據或來源不合規
- **WHEN** 某棟建物有 `levels_min` 但缺 `levels_min_basis`，或 `official` 的網址不在 `ntou.edu.tw`／`.gov.tw` 網域
- **THEN** 建物資料驗證失敗

#### Scenario: 只有下限不通過發布驗證
- **WHEN** 以 `--release` 驗證只有 `levels_min` 而 `levels` 為 null 的一般建物
- **THEN** 驗證失敗並列出該建物，草稿驗證則通過並在摘要中另列「下限」筆數

### Requirement: 碼頭不需要樓層
資料集 MAY 以 `kind: "pier"` 標示碼頭等水上平台；`kind` 只允許 `building`（預設）或 `pier`。`kind: "pier"` 的項目 MUST NOT 被要求有樓層，發布驗證 MUST NOT 因它沒有樓層而失敗，且地圖 MUST NOT 替它捏造高度。

#### Scenario: 碼頭通過發布驗證
- **WHEN** 以 `--release` 驗證一個 `kind` 為 `pier` 且 `levels` 為 null 的項目
- **THEN** 該項目不產生缺樓層錯誤，也不計入已查證比例的分母

#### Scenario: 非法 kind
- **WHEN** 某項目的 `kind` 不是 `building` 或 `pier`
- **THEN** 建物資料驗證失敗

#### Scenario: 地圖不替碼頭拉高
- **WHEN** 地圖顯示 `kind` 為 `pier` 的項目
- **THEN** 該項目以平面外形呈現，不依樓層拉伸

# 建物樓層待查清單（F-10）

- 查核日期：2026-12-31
- 總計：`data/campus-buildings.geojson` 共 **64 棟**（基隆 57 棟〔含校外主校區圖 #54 木蘭大樓〕、馬祖 7 棟），已確認地上總樓層數 **22/64 棟**（基隆 20/57 棟詳見 [add-map-landing-view.md](add-map-landing-view.md#f-10建物樓層基隆-2057馬祖-27合計-2264-已查證4264-待查)；馬祖 2/7 棟詳見 [add-matsu-campus-switch.md](add-matsu-campus-switch.md#馬祖校區-osm-建物與樓層查核2026-12-31)），尚待確認 **42/64 棟**（基隆 37 棟、馬祖 5 棟，本表全部維持 `levels: null`）。
- 嚴格原則：僅在官方或可驗證來源明確記載「地上總樓層數」時才填入 `levels`。凡僅有部分樓層線索（例如「某單位位於 4 樓」）、清潔範圍表未明載全棟、來源互有矛盾，或僅有 `osm_levels_hint` 者，一律保留 `null`。

## 建議人工處理方式

1. **優先向總務處（營繕組／保管組）索取校舍清冊**：可一次解決全部衝突與缺值，並補齊基隆 37 棟與馬祖 5 棟的 `levels`、`levels_source: "official"`、`levels_checked_on`、`levels_source_url`（書面清冊可填公文或函覆說明）。
2. **現場目視盤點**：針對無名稱建物及資料矛盾建物逐棟確認地上層數與邊界，填入 `levels_source: "survey"` 與 `levels_checked_on: "YYYY-MM-DD"`（`survey` 依規範可免填 `levels_source_url`）。

## 優先核對的衝突與異常項目

- **延平技術大樓（`way/367681569`）**：清潔範圍表寫「一至十樓及地下室」，共同教育中心公告卻有「11樓1102」，需確認地上 10 層或 11 層。
- **大型空蝕水槽實驗室（`way/367832853`）**：延平水下科技中心官網寫「地面四層」，清潔範圍表（水下噪音暨流體動力中心）寫「地上三層」，兩頁同屬 `ntou.edu.tw` 卻矛盾。
- **體育館（`way/367900184`）與學生活動中心（`way/367903052`）**：合建工程資料稱「地上 7 層」，清潔範圍表分別列「一至三樓」與「一至七樓及地下室」，且 OSM hint（4 vs 3）疑對應錯置。
- **電機二館（`way/367832849`）**：OSM 歷史顯示 `NoHead001` 曾將 `building:levels` 依序改為 `6→7→100→20`（原值 20 層已知錯誤），查無官方總樓層數。

## 參考共用線索來源

- 總務處清潔維護範圍一覽：<https://ga.ntou.edu.tw/p/412-1015-7381.php?Lang=zh-tw>（註：該表對海空大樓、延平技術大樓未列最高層，故僅在明寫「地上 N 層」或與其他獨立來源交叉相符時採認）
- 總務處飲水機位置表：<https://ga.ntou.edu.tw/p/412-1015-7379.php?Lang=zh-tw>（僅能作樓層下界線索，不可推論地上總樓層數）

## 基隆校區待查建物清單（37 棟）

| OSM ID | 建物名稱 | 中心座標（`lat, lng`）與地圖連結 | `osm_levels_hint` | 已查得線索／待核對衝突 |
|---|---|---|---|---|
| [way/1002847587](https://www.openstreetmap.org/way/1002847587) | 7-Eleven | [`25.148916, 121.778355`](https://www.openstreetmap.org/?mlat=25.148916&mlon=121.778355#map=18/25.148916/121.778355) | `null` | 無官方總樓層資料；位於男二舍旁之超商建物，建議現場確認是否獨立 1 層。 |
| [way/1484287274](https://www.openstreetmap.org/way/1484287274) | 綜合二館 | [`25.150542, 121.774960`](https://www.openstreetmap.org/?mlat=25.150542&mlon=121.774960#map=18/25.150542/121.774960) | 6 | 總務會議紀錄提及 505、506 教室（≥5 層）；飲水機表列 3、4 樓；未見官方明載地上總樓層數。 |
| [way/1484287823](https://www.openstreetmap.org/way/1484287823) | 五南文化廣場（海洋書坊） | [`25.150466, 121.775096`](https://www.openstreetmap.org/?mlat=25.150466&mlon=121.775096#map=18/25.150466/121.775096) | `null` | 2026-03-01 自圖書館拆分之附屬書坊建物；無官方總樓層數資料。 |
| [way/1488646510](https://www.openstreetmap.org/way/1488646510) | 機械A館 | [`25.150065, 121.777087`](https://www.openstreetmap.org/?mlat=25.150065&mlon=121.777087#map=18/25.150065/121.777087) | `null` | 未查獲明載地上總樓層數之官方文件。 |
| [way/1488866463](https://www.openstreetmap.org/way/1488866463) | 聲學實驗中心 | [`25.151228, 121.781211`](https://www.openstreetmap.org/?mlat=25.151228&mlon=121.781211#map=18/25.151228/121.781211) | `null` | 又稱昭奎樓；未查獲明載地上總樓層數之官方文件。 |
| [way/1495010199](https://www.openstreetmap.org/way/1495010199) | （未命名） | [`25.150569, 121.781750`](https://www.openstreetmap.org/?mlat=25.150569&mlon=121.781750#map=18/25.150569/121.781750) | `null` | 位於工學院與海洋工程綜合試驗館之間；總務處 114R-02 房屋表（https://ga.ntou.edu.tw/var/file/15/1015/img/482215815.pdf ）另列建號 `491-39` 河工一館為 6 層，待現場或圖籍確認是否對應此多邊形。 |
| [way/1495028535](https://www.openstreetmap.org/way/1495028535) | （未命名） | [`25.150144, 121.773586`](https://www.openstreetmap.org/?mlat=25.150144&mlon=121.773586#map=18/25.150144/121.773586) | 2 | OSM hint=2（2026-04-01 由 `fadesshaker` 建立）；無名稱與官方來源，建議現場確認。 |
| [way/1495029475](https://www.openstreetmap.org/way/1495029475) | （未命名） | [`25.149775, 121.773828`](https://www.openstreetmap.org/?mlat=25.149775&mlon=121.773828#map=18/25.149775/121.773828) | 2 | OSM hint=2（2026-04-01 由 `fadesshaker` 建立）；無名稱與官方來源，建議現場確認。 |
| [way/1495030738](https://www.openstreetmap.org/way/1495030738) | （未命名） | [`25.149764, 121.774141`](https://www.openstreetmap.org/?mlat=25.149764&mlon=121.774141#map=18/25.149764/121.774141) | 2 | OSM hint=2（2026-04-01 由 `fadesshaker` 建立）；無名稱與官方來源，建議現場確認。 |
| [way/1498230143](https://www.openstreetmap.org/way/1498230143) | 7-Eleven | [`25.150186, 121.775337`](https://www.openstreetmap.org/?mlat=25.150186&mlon=121.775337#map=18/25.150186/121.775337) | `null` | 無官方總樓層資料，建議現場確認。 |
| [way/1519743828](https://www.openstreetmap.org/way/1519743828) | （未命名） | [`25.150097, 121.779510`](https://www.openstreetmap.org/?mlat=25.150097&mlon=121.779510#map=18/25.150097/121.779510) | `null` | 無名稱與樓層線索，建議現場辨識。 |
| [way/1519743829](https://www.openstreetmap.org/way/1519743829) | （未命名） | [`25.149167, 121.774384`](https://www.openstreetmap.org/?mlat=25.149167&mlon=121.774384#map=18/25.149167/121.774384) | `null` | 無名稱與樓層線索，建議現場辨識。 |
| [way/1519743830](https://www.openstreetmap.org/way/1519743830) | 男厠 | [`25.148992, 121.775285`](https://www.openstreetmap.org/?mlat=25.148992&mlon=121.775285#map=18/25.148992/121.775285) | `null` | 無官方樓層線索，建議現場確認。 |
| [way/1519743831](https://www.openstreetmap.org/way/1519743831) | （未命名） | [`25.150013, 121.780148`](https://www.openstreetmap.org/?mlat=25.150013&mlon=121.780148#map=18/25.150013/121.780148) | `null` | 無名稱與樓層線索，建議現場辨識。 |
| [way/1520837769](https://www.openstreetmap.org/way/1520837769) | （未命名） | [`25.150872, 121.782252`](https://www.openstreetmap.org/?mlat=25.150872&mlon=121.782252#map=18/25.150872/121.782252) | 1 | OSM hint=1（原 OSM 名稱 `Amungus`，2026-05-29 由 `NoHead001` 建立，已清為 `null`）；建議現場確認用途與層數。 |
| [way/367681562](https://www.openstreetmap.org/way/367681562) | 綜合三館 | [`25.149394, 121.775481`](https://www.openstreetmap.org/?mlat=25.149394&mlon=121.775481#map=18/25.149394/121.775481) | `null` | 環安組位於綜合三館 4 樓（≥4 層）；飲水機表列 3、4 樓；未見官方明載地上總樓層數。 |
| [way/367681563](https://www.openstreetmap.org/way/367681563) | 會議中心 | [`25.149770, 121.775838`](https://www.openstreetmap.org/?mlat=25.149770&mlon=121.775838#map=18/25.149770/121.775838) | `null` | 內含海洋廳；未查獲明載地上總樓層數之官方文件。 |
| [way/367681565](https://www.openstreetmap.org/way/367681565) | 操船模擬機室 | [`25.149515, 121.778113`](https://www.openstreetmap.org/?mlat=25.149515&mlon=121.778113#map=18/25.149515/121.778113) | `null` | 未查獲明載地上總樓層數之官方文件。 |
| [way/367681567](https://www.openstreetmap.org/way/367681567) | 商船學系系館 | [`25.149789, 121.777799`](https://www.openstreetmap.org/?mlat=25.149789&mlon=121.777799#map=18/25.149789/121.777799) | `null` | 飲水機表列 2、5、6 樓（≥6 層）；未見官方明載地上總樓層數。 |
| [way/367681568](https://www.openstreetmap.org/way/367681568) | 機械B館和圖資處 | [`25.150208, 121.776736`](https://www.openstreetmap.org/?mlat=25.150208&mlon=121.776736#map=18/25.150208/121.776736) | `null` | 圖資處網頁記載系統網路服務位於機械 B 館 4 樓（≥4 層）；飲水機表列機械系館 2、3 樓與電算中心 2、3 樓；未見官方明載地上總樓層數。 |
| [way/367681569](https://www.openstreetmap.org/way/367681569) | 延平技術大樓 | [`25.149234, 121.777826`](https://www.openstreetmap.org/?mlat=25.149234&mlon=121.777826#map=18/25.149234/121.777826) | `null` | **【衝突待核對】** 清潔範圍表寫「一至十樓及地下室」，飲水機表至 10 樓，但共同教育中心公告（https://gec.ntou.edu.tw/p/404-1027-68300.php?Lang=zh-tw）記載「延平技術大樓11樓1102」；地上總樓層數（10 或 11 層）須核對。 |
| [way/367681573](https://www.openstreetmap.org/way/367681573) | 游泳池 | [`25.149088, 121.779036`](https://www.openstreetmap.org/?mlat=25.149088&mlon=121.779036#map=18/25.149088/121.779036) | `null` | 清潔範圍表提及「一樓男、女更衣室、二樓廁所」（≥2 層）；未明載地上總樓層數。 |
| [way/367681578](https://www.openstreetmap.org/way/367681578) | 第一餐廳FRB | [`25.148878, 121.775240`](https://www.openstreetmap.org/?mlat=25.148878&mlon=121.775240#map=18/25.148878/121.775240) | `null` | 飲水機表列 2、3 樓；文創系（`ccdi.ntou.edu.tw`）位於第一餐廳 3 樓（≥3 層）；未見官方明載地上總樓層數。 |
| [way/367832837](https://www.openstreetmap.org/way/367832837) | 海事大樓 | [`25.149621, 121.774254`](https://www.openstreetmap.org/?mlat=25.149621&mlon=121.774254#map=18/25.149621/121.774254) | `null` | 校內網頁提及海事大樓 625／MAF626（≥6 層）；飲水機表列 2、3、5 樓；未見官方明載地上總樓層數。 |
| [way/367832839](https://www.openstreetmap.org/way/367832839) | 綜合一館 | [`25.149540, 121.773092`](https://www.openstreetmap.org/?mlat=25.149540&mlon=121.773092#map=18/25.149540/121.773092) | `null` | 清潔範圍表（項次 6）寫「(一至四樓)」，非明載「地上四層」（該表對海空、延平技術大樓亦未列最高層）；地科相關空間位於 4 樓（≥4 層）；保守維持 `null`。 |
| [way/367832840](https://www.openstreetmap.org/way/367832840) | 海洋環境資訊系系館 | [`25.149830, 121.773406`](https://www.openstreetmap.org/?mlat=25.149830&mlon=121.773406#map=18/25.149830/121.773406) | `null` | 飲水機表列「海洋系館 1、2 樓」，無法確認是否為單一建物地上總樓層。 |
| [way/367832842](https://www.openstreetmap.org/way/367832842) | 環漁系館 | [`25.149565, 121.772147`](https://www.openstreetmap.org/?mlat=25.149565&mlon=121.772147#map=18/25.149565/121.772147) | `null` | 飲水機表列 2、4 樓（≥4 層）；未見官方明載地上總樓層數。 |
| [way/367832844](https://www.openstreetmap.org/way/367832844) | 食品工程館 | [`25.150752, 121.773094`](https://www.openstreetmap.org/?mlat=25.150752&mlon=121.773094#map=18/25.150752/121.773094) | `null` | 飲水機表列 2、3 樓；陸生動物實驗中心沿革提及曾設於食品工程館 3 樓（≥3 層）；未見官方明載地上總樓層數。 |
| [way/367832846](https://www.openstreetmap.org/way/367832846) | 食品科學學系館 | [`25.150613, 121.773684`](https://www.openstreetmap.org/?mlat=25.150613&mlon=121.773684#map=18/25.150613/121.773684) | `null` | 飲水機表列 1 樓；未見官方明載地上總樓層數。 |
| [way/367832849](https://www.openstreetmap.org/way/367832849) | 電機二館 | [`25.150936, 121.780195`](https://www.openstreetmap.org/?mlat=25.150936&mlon=121.780195#map=18/25.150936/121.780195) | `null` | **【已知錯誤】** OSM 歷史紀錄顯示 `NoHead001` 於 2026-04-01～05-22 將 `building:levels` 依序改為 `6→7→100→20`，原值 20 層不可信；總務會議紀錄提及 3 樓女廁（≥3 層），查無官方總樓層數。 |
| [way/367832850](https://www.openstreetmap.org/way/367832850) | 工學院 | [`25.150527, 121.781180`](https://www.openstreetmap.org/?mlat=25.150527&mlon=121.781180#map=18/25.150527/121.781180) | `null` | 飲水機表列 B1；未見官方明載工學院地上總樓層數。註：總務處 114R-02 房屋表（https://ga.ntou.edu.tw/var/file/15/1015/img/482215815.pdf ）另列建號 `491-39` 河工一館為 6 層，待確認是否與本多邊形或鄰近 `way/1495010199` 對應。 |
| [way/367832851](https://www.openstreetmap.org/way/367832851) | 海洋工程綜合試驗館 | [`25.150174, 121.782212`](https://www.openstreetmap.org/?mlat=25.150174&mlon=121.782212#map=18/25.150174/121.782212) | `null` | 飲水機表列 1 樓；未見官方明載地上總樓層數。 |
| [way/367832853](https://www.openstreetmap.org/way/367832853) | 大型空蝕水槽實驗室 | [`25.149801, 121.782950`](https://www.openstreetmap.org/?mlat=25.149801&mlon=121.782950#map=18/25.149801/121.782950) | `null` | **【官方矛盾待核對】** 延平水下科技中心官網（https://se.ntou.edu.tw/p/405-1058-69347,c8037.php?Lang=zh-tw ）寫「地下兩層、地面四層」，但清潔範圍表（項次 27「水下噪音暨流體動力中心」）寫「地下二層、地上三層」，飲水機表列 3 樓；須向總務處核對。 |
| [way/367832868](https://www.openstreetmap.org/way/367832868) | （未命名） | [`25.150637, 121.775856`](https://www.openstreetmap.org/?mlat=25.150637&mlon=121.775856#map=18/25.150637/121.775856) | `null` | 無名稱與樓層線索，建議現場辨識。 |
| [way/367900184](https://www.openstreetmap.org/way/367900184) | 體育館 | [`25.150143, 121.779344`](https://www.openstreetmap.org/?mlat=25.150143&mlon=121.779344#map=18/25.150143/121.779344) | 4 | **【複合量體與 hint 疑義】** OSM hint=4；世正開發（https://www.centurydev.com.tw/%E6%B5%B7%E6%B4%8B%E5%A4%A7%E5%AD%B8%E5%AD%B8%E7%94%9F%E6%B4%BB%E5%8B%95%E4%B8%AD%E5%BF%83/ ）稱合建工程地下 1 層、地上 7 層；清潔範圍表（項次 33）體育館新建大樓寫「一至三樓」；飲水機表列體育館 1～2 樓；宗邁建築師事務所頁面僅詳述 B1～3F；且與相鄰 `way/367903052` hint（體育館 4 vs 學生活動中心 3）疑對應錯置，須現場確認。 |
| [way/367903052](https://www.openstreetmap.org/way/367903052) | 學生活動中心 | [`25.150054, 121.780064`](https://www.openstreetmap.org/?mlat=25.150054&mlon=121.780064#map=18/25.150054/121.780064) | 3 | **【複合量體與 hint 疑義】** OSM hint=3；清潔範圍表（項次 28）活動中心新建大樓寫「一至七樓及地下室」；飲水機表列活動中心 B1～6 樓；詳見 `way/367900184` 說明，須現場確認兩棟邊界與各自地上層數。 |
| [way/603542079](https://www.openstreetmap.org/way/603542079) | 電機一館 | [`25.150696, 121.780614`](https://www.openstreetmap.org/?mlat=25.150696&mlon=121.780614#map=18/25.150696/121.780614) | `null` | 106-1 行政會議紀錄提及「電機 1 館 5、6 樓陽台」（≥6 層）；飲水機表列 2、3 樓；未見官方明載地上總樓層數。 |

## 馬祖校區待查建物清單（5 棟）

| OSM ID | 建物名稱（官方地圖對應） | 中心座標（`lat, lng`）與地圖連結 | `osm_levels_hint` | 已查得線索／待核對事項 |
|---|---|---|---|---|
| [way/1448325164](https://www.openstreetmap.org/way/1448325164) | （未命名） | [`26.215282, 119.974189`](https://www.openstreetmap.org/?mlat=26.215282&mlon=119.974189#map=19/26.215282/119.974189) | `null` | 2025-11-08 新增於 OSM，面積約 44 m²，位於校區西南角；官方地圖未標示名稱，建議現場確認用途與層數。 |
| [way/1448325166](https://www.openstreetmap.org/way/1448325166) | 餐廳及自習室 | [`26.215747, 119.974716`](https://www.openstreetmap.org/?mlat=26.215747&mlon=119.974716#map=19/26.215747/119.974716) | `null` | 2025-11-08 新增於 OSM，面積約 217 m²；對照官方地圖⑥位置，查無明載地上總樓層數之官方來源，建議現場或向總務處確認。 |
| [way/238452369](https://www.openstreetmap.org/way/238452369) | 行政辦公室 | [`26.215498, 119.974132`](https://www.openstreetmap.org/?mlat=26.215498&mlon=119.974132#map=19/26.215498/119.974132) | `null` | 面積約 181 m²；對照官方地圖①位置（原坂里國小保留校舍），查無明載地上總樓層數之官方來源，建議現場或向校方確認。 |
| [way/238452371](https://www.openstreetmap.org/way/238452371) | 教職員宿舍 | [`26.215227, 119.974331`](https://www.openstreetmap.org/?mlat=26.215227&mlon=119.974331#map=19/26.215227/119.974331) | `null` | 面積約 324 m²；對照官方地圖③位置（原坂里國小保留校舍），查無明載地上總樓層數之官方來源，建議現場或向校方確認。 |
| [way/238452373](https://www.openstreetmap.org/way/238452373) | 學生活動大樓 | [`26.215778, 119.974566`](https://www.openstreetmap.org/?mlat=26.215778&mlon=119.974566#map=19/26.215778/119.974566) | `null` | 面積約 420 m²；對照官方地圖⑤位置（原坂里國小保留校舍），查無明載地上總樓層數之官方來源，建議現場或向校方確認。 |

> 註：官方地圖「⑧ 海洋實驗室」於 OSM `way/237174204` 內目前無多邊形；另 `way/238452370`（王光祥暨海大校友國際學舍，已確認 3F）輪廓為 2017 年舊教室多邊形，未來 OSM 更新後需同步幾何。

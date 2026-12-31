# W5 部署與外連查核

查核日期為 2026-12-30（執行環境 UTC 日期）。本次查閱公開文件並測試公開網址，未變更 Pages、DNS 或校內主機。

## F-14 預覽存取控制

**信心高**，依據 [Cloudflare Pages Preview deployments](https://developers.cloudflare.com/pages/configuration/preview-deployments/)。

預覽網址預設公開。在 Workers & Pages 選擇專案，進入 Settings → General → Enable access policy。這項設定涵蓋預覽網址，不會自動保護正式的專案 pages.dev 網址或自訂網域。

實際驗收時，先用不含全景的測試版本，以無痕視窗確認未登入者不能讀取預覽頁與資源，再用獲准的帳號確認可以開啟。確認前停用自動預覽，僅供本機使用。這份文件不代表已通過 5.1。

## F-17 外部 DNS 綁定子網域

**信心高**，依據 [Cloudflare Pages Custom domains](https://developers.cloudflare.com/pages/configuration/custom-domains/)。

校方若保留現有 DNS，可用子網域，不必移轉整個 ntou.edu.tw 的名稱伺服器。G0-4 至 G0-6 核准且選定託管方式後，才可安排切換。

1. 在 Workers & Pages 選擇專案，進入 Custom domains → Set up a custom domain，登錄核准的完整子網域。跳過此步驟而只新增 CNAME 可能出現 522。
2. 由 DNS 管理員保存既有記錄，於核准的切換時段設定該子網域的 CNAME 指向 `<project>.pages.dev`。自訂網域要等正式部署存在才會提供網站內容。
3. 核對 Pages 網域狀態、DNS 查詢結果、HTTPS 憑證及首頁回應，再測試舊入口轉址。這些是待執行的驗收步驟。

## F-18 校內外連

從 [index.html](https://3dcampusguide.ntou.edu.tw/index.html) 與 [index2.html](https://3dcampusguide.ntou.edu.tw/index2.html) 的 openlink 函式去重後，共 33 個入口，其中 30 個原用 HTTP，3 個原用 HTTPS。以 curl GET 測試原路徑的 HTTPS 版本，參照[海大學術單位一覽表](https://www.ntou.edu.tw/academics)、[校方首頁](https://www.ntou.edu.tw/)及各單位首頁確認替代網址。

[逐筆清單](../../data/external-links.json)記錄來源行號、舊網址、原路徑 HTTPS 狀態（null 表示未取得 HTTP 回應）、重測網址、日期與結果。29 個單位入口取得 HTTPS 200 與 HTML，已核對網頁標題或單位名稱。可達性信心高，舊入口與現行單位對應信心中。以下四筆保留 HTTPS 重測目標，暫不提供給訪客。

| 舊入口 | 結果 |
| --- | --- |
| www.ios.ntou.edu.tw/ | 503 |
| www.iag.ntou.edu.tw/bin/home.php | 503 |
| www.ntou.edu.tw/files/11-1000-996.php?Lang=zh-tw | 404 |
| www.ntou.edu.tw/files/11-1000-97.php?Lang=zh-tw | 404 |

[GitHub Actions 交叉檢查](https://github.com/linjinhsien/ntou-3dcampus-guide/actions/runs/52835868917)亦確認 29 個單位入口通過、兩個舊頁 404。www.ios 連線逾時（curl 28），www.iag 憑證驗證失敗（curl 60）。清單的 status 是本機結果，github_curl_exit 保留第二次檢測的連線錯誤。

以上四筆的替代網址信心低，需校方確認。503 可能與測試網路有關。沒有足夠證據將任何一筆列為只支援 HTTP。清單僅供稽核，不會將舊網址打包至網站。

## F-19 地圖圖片

[中文圖](https://www.oga.ntou.edu.tw/wp-content/uploads/2019/08/%E6%96%B0%E5%9C%B0%E5%9C%96-2.jpg)及[英文圖](https://www.oga.ntou.edu.tw/wp-content/uploads/2019/08/map_layout_20190730_EG.jpg)在本機均回傳 HTTPS 200、image/jpeg，但 GitHub Actions 兩筆皆因 TLS 憑證驗證失敗（curl 60）而無法載入。跨環境可用性信心低，清單保留待確認。授權仍待 G0-3 確認，兩張圖均未納入建置。

## 外連收尾（task 4.4，查核日期 2026-12-31）

本節更新 F-18、F-19 中「暫不提供」的六筆結論。F-18 的表格保留為 2026-12-30 的原始紀錄。

查證方式：Felo search 在此環境未設定金鑰而無法使用，改用內建 web search（對舊網址無有用結果），再直接讀校方官網與 Wayback Machine 存檔（經 web_fetch 讀取）。驗證指令：`curl -sSL`（GET）與專案檢查腳本。校內伺服器對 `curl -I`（HEAD）回 403，GET 則回 200，腳本使用 GET，故以 GET 結果為準。每次請求間隔 3 至 5 秒，無重試轟炸。

### 四筆單位網址

| 舊網址 | 舊站是哪個單位 | 新網址 | 驗證（2026-12-31） | 信心 |
| --- | --- | --- | --- | --- |
| www.ios.ntou.edu.tw | 光電科學研究所（IOS，Institute of Optoelectronic Sciences） | https://omt.ntou.edu.tw/ | GET 200，text/html | 中 |
| www.iag.ntou.edu.tw/bin/home.php | 應用地球科學研究所（IAG），現名地球科學研究所 | https://ies.ntou.edu.tw/ | GET 200，text/html | 高 |
| www.ntou.edu.tw/files/11-1000-996.php | 海洋文化研究所 | https://ioc.ntou.edu.tw/ | GET 200，text/html | 高 |
| www.ntou.edu.tw/files/11-1000-97.php | 校方「行政單位」清單頁 | https://www.ntou.edu.tw/administration | GET 200，text/html | 中 |

來源：

- ios：[2024-07-11 存檔頁](https://web.archive.org/web/20240711022207/http://www.ios.ntou.edu.tw/)頁尾為光電科學研究所。[光電與材料科技學系「歷史沿革」](https://omt.ntou.edu.tw/p/412-1064-7466.php?Lang=zh-tw)說明光電所（1997 年成立）與材料所併入該系，2018 年教育部通過碩班併入。[校方學術單位一覽](https://www.ntou.edu.tw/academics)列有該系，網址為 omt.ntou.edu.tw。中信心的原因：光電所已不存在，新網址是繼承單位而非同名單位。
- iag：[2020-09-22 存檔頁](https://web.archive.org/web/20200922090510/http://www.iag.ntou.edu.tw/bin/home.php)頁尾為 Institute of Earth Sciences。[地球科學研究所「簡介」](https://ies.ntou.edu.tw/p/412-1080-287.php?Lang=zh-tw)載明民國 93 年更名為應用地球科學研究所、106 年 8 月 1 日更名為地球科學研究所。[校方學術單位頁](https://www.ntou.edu.tw/academics/ies)連到 ies.ntou.edu.tw。
- 11-1000-996：[2019-07-18 存檔頁](https://web.archive.org/web/20190718043338/https://www.ntou.edu.tw/files/11-1000-996.php?Lang=zh-tw)標題與內文為海洋文化研究所。[校方學術單位頁](https://www.ntou.edu.tw/academics/ntouioc)連到 ioc.ntou.edu.tw，該站標題為海洋文化研究所。
- 11-1000-97：[2019-07-18 存檔頁](https://web.archive.org/web/20190718052335/https://www.ntou.edu.tw/files/11-1000-97.php?Lang=zh-tw)標題為「行政單位」，內容是各處室清單。現行對應頁為[行政單位一覽表](https://www.ntou.edu.tw/administration)（[網站導覽](https://www.ntou.edu.tw/sitemap)列出）。中信心的原因：3D 導覽按鈕原本想指向清單中的哪個單位，無從得知。按鈕標籤在 Unity 程式內，不在 HTML。

2026-12-31 以專案腳本的邏輯對四個新網址各做一次 GET：皆 HTTP 200、`text/html; charset=UTF-8`、無轉址。

### 需要人確認

- ios 與 11-1000-97 兩筆是「對應到繼承單位或總覽頁」，不是原單位本身。請校方或專案負責人確認 3D 導覽按鈕的標籤與期望目標。
- 舊站 ios 目前連線逾時（curl 28），iag 舊主機憑證已於 2024-01-04 過期（`CERT_HAS_EXPIRED`），兩者皆不應再當外連使用。ios 以 curl 與 TLS 連線各試一次皆逾時，未再重試，避免對校內伺服器連續請求。
- 清單的 `legacy_https_status` 保留 2026-12-30 對舊網址的結果，未改寫。

### 兩張舊地圖：憑證差異

結論：主機名稱與憑證不符，信心高；2026-12-30 本機曾得到 200 的原因無法判定。

證據（2026-12-31，沙箱無 openssl，改用 Node `tls` 唯讀連線取得憑證，並以 `curl -v` 對照）：

- www.oga.ntou.edu.tw:443 回傳憑證 CN=`*.ntou.edu.tw`，SAN 只有 `*.ntou.edu.tw` 與 `ntou.edu.tw`。萬用字元只涵蓋一層子網域，`www.oga.ntou.edu.tw` 是兩層，所以不符。curl 回報 `no alternative certificate subject name matches target hostname`（exit 60），與 GitHub Actions 的 exit 60 一致。
- 憑證鏈完整且受信任：伺服器送出 TWCA SSL Certification Authority、TWCA CYBER Root CA G3、TWCA CYBER Root CA，終點為 TWCA Global Root CA。對 `oga.ntou.edu.tw`（無 www）的連線 `authorized: true`。因此原因不是缺少中繼憑證。
- 同一台主機去掉 `www.` 後，HEAD 請求 `https://oga.ntou.edu.tw/wp-content/uploads/2019/08/map_layout_20190730_EG.jpg` 回 200、`image/jpeg`（未下載圖片內容）。
- 連續三次（間隔 8 秒）重測，本機這次也都是 exit 60，並未得到 200。

無法判定的部分：2026-12-30 紀錄的「本機 200」無法重現。可能是當時的本機測試用了不驗證憑證的選項，或伺服器當時送出不同憑證，現有資料無法區分。清單因此把兩筆的 `status` 改為 null，`https_available` 維持 null。

處置：兩張圖仍不納入網站，未下載進 repo，授權仍待 G0-3。若日後要用，應向校方確認使用 `oga.ntou.edu.tw`（無 www）或修正憑證，並先取得授權。

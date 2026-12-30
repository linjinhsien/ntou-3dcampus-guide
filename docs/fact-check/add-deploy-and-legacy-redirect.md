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

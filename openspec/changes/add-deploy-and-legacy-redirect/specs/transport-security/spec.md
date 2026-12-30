# Spec Delta

## Purpose

確保校園導覽網站所有資源都經 https 傳輸、不產生混合內容，並以安全標頭與外連檢查避免舊站的 http 問題再次出現。

## ADDED Requirements

### Requirement: 所有子資源使用 https
網站的所有子資源（腳本、樣式、圖片、圖磚、字型、全景）MUST 透過 https 或同站相對路徑載入。建置產出中出現 `http://` 子資源 MUST 讓檢查失敗。

#### Scenario: 引入 http 圖片
- **WHEN** 某次變更在頁面或資料中加入 `http://` 圖片
- **THEN** 混合內容檢查失敗並指出檔案與位置

#### Scenario: 瀏覽器無混合內容警告
- **WHEN** 在瀏覽器開啟首頁、兩個校區、77 個景點與全景
- **THEN** 主控台沒有任何混合內容警告

### Requirement: 以安全標頭強制 https
網站 SHALL 送出 Content-Security-Policy，限制資源來源為本站與已核准的外部來源，並包含 `upgrade-insecure-requests`。網站 MUST 送出 HSTS 標頭。

#### Scenario: 檢查回應標頭
- **WHEN** 請求首頁
- **THEN** 回應含 Content-Security-Policy（含 `upgrade-insecure-requests`）與 Strict-Transport-Security

### Requirement: 外連優先使用 https
網站中的外部連結 SHALL 在目標支援 https 時使用 https。目標只支援 http 的連結 MUST 在外連清單中標註並記錄檢查日期，並在新分頁開啟時加上 `rel="noopener noreferrer"`。

#### Scenario: 目標支援 https
- **WHEN** 外連目標可透過 https 開啟
- **THEN** 網站上的連結使用 https

#### Scenario: 外連清單過期
- **WHEN** 外連清單的檢查日期超過 180 天
- **THEN** 定期檢查回報需要重新檢查的連結
